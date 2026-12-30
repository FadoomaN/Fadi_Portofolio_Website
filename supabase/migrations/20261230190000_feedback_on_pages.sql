-- Likes, dislikes and comments on projects and Journey threads, beside the stories that have them already.
-- The tables keep their names and rows. A row belongs to a story (entry_id) or to a project or thread (thread_id).
begin;

alter table public.threads add column comments_enabled boolean not null default true;

alter table public.entry_reactions drop constraint entry_reactions_pkey;
alter table public.entry_reactions
  add column id uuid primary key default gen_random_uuid(),
  add column thread_id uuid references public.threads (id) on delete cascade,
  alter column entry_id drop not null,
  add constraint entry_reactions_one_page check (num_nonnulls(entry_id, thread_id) = 1),
  add constraint entry_reactions_story_visitor_key unique (entry_id, visitor_hash),
  add constraint entry_reactions_thread_visitor_key unique (thread_id, visitor_hash);

alter table public.entry_comments
  add column thread_id uuid references public.threads (id) on delete cascade,
  alter column entry_id drop not null,
  add constraint entry_comments_one_page check (num_nonnulls(entry_id, thread_id) = 1);
create index entry_comments_thread_status_created_idx
  on public.entry_comments (thread_id, status, created_at desc, id desc) where thread_id is not null;
create index entry_comments_visitor_idx on public.entry_comments (visitor_hash, created_at desc);

grant select (thread_id) on public.entry_comments to anon, authenticated;
drop policy "Published comments on visible entries" on public.entry_comments;
-- The inner queries follow the reader's own access, so comments leave the site together with their page.
create policy "Published comments on visible pages" on public.entry_comments for select to anon, authenticated
  using (status = 'published' and (
    exists (select 1 from public.thread_entries e where e.id = entry_id)
    or exists (select 1 from public.threads t where t.id = thread_id)
  ));

-- Browsers that passed the check for people. The check counts for a day, so that nobody meets it at every like.
create table public.checked_visitors (
  visitor_hash text primary key,
  checked_at timestamptz not null default now()
);
create index checked_visitors_checked_at_idx on public.checked_visitors (checked_at);
alter table public.checked_visitors enable row level security;
revoke all on public.checked_visitors from anon, authenticated;
grant select, insert, update, delete on public.checked_visitors to service_role;
grant select, insert, update, delete on public.entry_reactions, public.entry_comments to service_role;

-- The page that feedback belongs to: a story, a project or a Journey thread. No row when visitors cannot open it.
create function public.feedback_page(p_kind text, p_id uuid)
returns table (entry_id uuid, thread_id uuid, comments_enabled boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, null::uuid, e.comments_enabled
  from public.thread_entries e
  where p_kind = 'story' and e.id = p_id and public.entry_is_public(e.id)
  union all
  select null::uuid, t.id, t.comments_enabled
  from public.threads t
  where t.id = p_id and t.status = 'published'
    and t.destination = case p_kind when 'project' then 'projects' when 'thread' then 'journey' end;
$$;

-- What visitors see of the feedback on a page. It never names who reacted or wrote.
create function public.page_feedback(
  p_kind text, p_id uuid, p_visitor uuid default null,
  p_before timestamptz default null, p_before_id uuid default null
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  page record;
begin
  select * into page from public.feedback_page(p_kind, p_id);
  if not found then
    raise exception 'Page not found' using errcode = 'P0002';
  end if;

  return (
    select jsonb_build_object(
      'likes', count(*) filter (where value = 1),
      'dislikes', count(*) filter (where value = -1),
      'vote', coalesce(max(value) filter (where visitor_hash = md5(p_visitor::text)), 0))
    from public.entry_reactions
    where entry_id = page.entry_id or thread_id = page.thread_id
  ) || jsonb_build_object(
    'commentsEnabled', page.comments_enabled,
    'commentCount', (
      select count(*) from public.entry_comments
      where status = 'published' and (entry_id = page.entry_id or thread_id = page.thread_id)),
    -- One more than a page of the list holds, so that the reader knows whether there are more.
    'comments', (
      select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at desc, c.id desc), '[]') from (
        select id, parent_comment_id, author_name, body, created_at from public.entry_comments
        where status = 'published' and (entry_id = page.entry_id or thread_id = page.thread_id)
          and (p_before is null or (created_at, id) < (p_before, p_before_id))
        order by created_at desc, id desc limit 21
      ) as c)
  );
end;
$$;

create function public.remember_checked_visitor(p_visitor uuid) returns void
language sql security invoker set search_path = '' as $$
  delete from public.checked_visitors where checked_at < now() - interval '1 day';
  insert into public.checked_visitors (visitor_hash) values (md5(p_visitor::text))
  on conflict (visitor_hash) do update set checked_at = now();
$$;

-- Stores a like (1) or a dislike (-1), or takes it back (0). HC001 means that the check for people comes first.
create function public.save_reaction(p_kind text, p_id uuid, p_visitor uuid, p_value integer)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  visitor text := md5(p_visitor::text);
  page record;
begin
  select * into page from public.feedback_page(p_kind, p_id);
  if not found then
    raise exception 'Page not found' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from public.checked_visitors where visitor_hash = visitor and checked_at > now() - interval '1 day'
  ) then
    raise exception 'The check for people comes first' using errcode = 'HC001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(visitor, 0));
  delete from public.entry_reactions
  where visitor_hash = visitor and value <> p_value and (entry_id = page.entry_id or thread_id = page.thread_id);
  if p_value <> 0 then
    insert into public.entry_reactions (entry_id, thread_id, visitor_hash, value)
    values (page.entry_id, page.thread_id, visitor, p_value)
    on conflict do nothing;
  end if;
  return public.page_feedback(p_kind, p_id, p_visitor);
end;
$$;

-- Stores a comment that the server has checked. A held one keeps the status "pending" until the owner has read it.
create function public.save_comment(
  p_kind text, p_id uuid, p_visitor uuid, p_name text, p_body text, p_request uuid, p_held boolean
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  visitor text := md5(p_visitor::text);
  written text := lower(btrim(p_body));
  page record;
  is_waiting boolean;
begin
  select * into page from public.feedback_page(p_kind, p_id);
  if not found then
    raise exception 'Page not found' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(visitor, 0));

  -- The same request again, after a lost answer, does not publish the comment twice.
  select status = 'pending' into is_waiting from public.entry_comments
  where visitor_hash = visitor and request_id = p_request;
  if not found then
    if not page.comments_enabled then
      raise exception 'Comments are closed' using errcode = '22023';
    end if;
    if (select count(*) >= 5 from public.entry_comments
        where visitor_hash = visitor and created_at > now() - interval '1 hour') then
      raise exception 'Please wait before trying again' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.entry_comments
        where visitor_hash = visitor and lower(btrim(body)) = written and created_at > now() - interval '1 day') then
      raise exception 'This comment was already posted' using errcode = '22023';
    end if;

    -- A longer text that somebody else also sent today is most likely advertising. Short ones, such as "Nice work!", are not.
    is_waiting := p_held or (char_length(written) >= 30 and exists (
      select 1 from public.entry_comments
      where created_at > now() - interval '1 day' and lower(btrim(body)) = written));
    insert into public.entry_comments (entry_id, thread_id, visitor_hash, request_id, author_name, body, status)
    values (page.entry_id, page.thread_id, visitor, p_request, btrim(p_name), btrim(p_body),
      case when is_waiting then 'pending' else 'published' end);
  end if;
  return public.page_feedback(p_kind, p_id, p_visitor) || jsonb_build_object('held', is_waiting);
end;
$$;

-- Every page that somebody has reacted to or commented on, for the owner. Row-level security keeps others out.
create function public.feedback_by_page() returns table (
  kind text, title text, path text, likes bigint, dislikes bigint, comments bigint, waiting bigint, latest_at timestamptz
) language sql stable security invoker set search_path = '' as $$
  with feedback as (
    select entry_id, thread_id, value, null as status, updated_at as happened_at from public.entry_reactions
    union all
    select entry_id, thread_id, null, status, created_at from public.entry_comments
  ), counted as (
    select entry_id, thread_id,
      count(*) filter (where value = 1) as likes,
      count(*) filter (where value = -1) as dislikes,
      count(*) filter (where status = 'published') as comments,
      count(*) filter (where status = 'pending') as waiting,
      max(happened_at) as latest_at
    from feedback group by entry_id, thread_id
  )
  select
    case when c.entry_id is not null then 'story' when t.destination = 'projects' then 'project' else 'thread' end,
    coalesce(s.title, e.title, t.title),
    '/' || t.destination || '/' || t.slug || coalesce('/' || s.slug, ''),
    c.likes, c.dislikes, c.comments, c.waiting, c.latest_at
  from counted c
  left join public.thread_entries e on e.id = c.entry_id
  left join public.thread_subthreads s on s.id = e.subthread_id
  join public.threads t on t.id = coalesce(c.thread_id, e.thread_id)
  order by c.latest_at desc;
$$;

-- As before, and with projects and threads.
create or replace function public.weekly_summary_due() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with period as (
    select n.summarized_until as since, monday.until
    from public.owner_notifications n, public.latest_mailing_time('weekly') as monday (until)
    where n.weekly_summary and n.summarized_until < monday.until
  ), feedback as (
    select r.entry_id, r.thread_id, r.value, null as status
    from public.entry_reactions r, period
    where r.updated_at > period.since and r.updated_at <= period.until
    union all
    select c.entry_id, c.thread_id, null, c.status
    from public.entry_comments c, period
    where c.created_at > period.since and c.created_at <= period.until and c.status in ('published', 'pending')
  ), pages as (
    select coalesce(s.title, e.title, t.title) as title,
      count(*) filter (where f.value = 1) as likes,
      count(*) filter (where f.value = -1) as dislikes,
      count(*) filter (where f.status is not null) as comments,
      count(*) filter (where f.status = 'pending') as waiting
    from feedback f
    left join public.thread_entries e on e.id = f.entry_id
    left join public.thread_subthreads s on s.id = e.subthread_id
    left join public.threads t on t.id = f.thread_id
    group by f.entry_id, f.thread_id, s.title, e.title, t.title
  )
  select jsonb_build_object('until', until, 'pages', (
    select coalesce(jsonb_agg(to_jsonb(p) order by p.comments desc, p.likes desc, p.title), '[]') from pages p
  )) from period;
$$;

-- As before, and with the comment setting of a project.
create or replace function public.publish_content(
  p_kind text, p_id uuid, p_base_version integer, p_snapshot jsonb, p_fields jsonb, p_document jsonb,
  p_replaced jsonb default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  saved jsonb;
  live_table text := case p_kind
    when 'project' then 'threads'
    when 'journey' then 'thread_subthreads'
    when 'devlog' then 'project_dev_logs'
    else 'manual_news'
  end;
begin
  if p_kind = 'devlog' then
    -- A release that becomes a log may lose its version, so the kind changes first.
    update public.project_dev_logs set kind = 'log' where id = p_id and kind = 'release'
      and coalesce(p_fields->>'kind', 'log') = 'log';
  end if;
  saved := public.put_content_live(p_kind, p_id, p_base_version, p_snapshot, p_fields, p_document, p_replaced);
  if p_kind = 'devlog' then
    update public.project_dev_logs
    set kind = coalesce(p_fields->>'kind', 'log'), changes = coalesce(p_fields->'changes', '[]')
    where id = p_id;
  end if;
  if p_kind = 'project' then
    update public.threads set comments_enabled = coalesce((p_fields->>'comments_enabled')::boolean, true)
    where id = p_id;
  end if;
  execute format('update public.%I set share_title = $1, share_description = $2 where id = $3', live_table)
  using coalesce(p_fields->>'share_title', ''), coalesce(p_fields->>'share_description', ''), p_id;
  return saved;
end;
$$;

revoke all on function
  public.feedback_page(text, uuid),
  public.page_feedback(text, uuid, uuid, timestamptz, uuid),
  public.remember_checked_visitor(uuid),
  public.save_reaction(text, uuid, uuid, integer),
  public.save_comment(text, uuid, uuid, text, text, uuid, boolean),
  public.feedback_by_page()
from public, anon, authenticated;
grant execute on function
  public.feedback_page(text, uuid),
  public.remember_checked_visitor(uuid),
  public.save_reaction(text, uuid, uuid, integer),
  public.save_comment(text, uuid, uuid, text, text, uuid, boolean)
to service_role;
grant execute on function public.page_feedback(text, uuid, uuid, timestamptz, uuid)
  to anon, authenticated, service_role;
grant execute on function public.feedback_by_page() to authenticated;

notify pgrst, 'reload schema';
commit;
