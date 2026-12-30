-- Polls with choices, and open questions, that the owner puts to visitors.
begin;

create table public.polls (
  id uuid primary key,
  kind text not null check (kind in ('choice', 'question')),
  question text not null check (char_length(question) between 1 and 200),
  note text not null default '' check (char_length(note) <= 500),
  -- [{ "id": uuid, "label": text }] in the order of the page. An open question has none.
  choices jsonb not null default '[]' check (jsonb_typeof(choices) = 'array'),
  status text not null default 'draft' check (status in ('draft', 'published')),
  -- Afterwards, visitors see the result and cannot answer.
  ends_at timestamptz,
  on_home boolean not null default false,
  -- The project or Journey thread whose page shows it. An article names the poll in its own text.
  thread_id uuid references public.threads (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint polls_choices_fit_kind check (
    case kind when 'choice' then jsonb_array_length(choices) between 2 and 10 else choices = '[]' end)
);
create index polls_thread_idx on public.polls (thread_id) where thread_id is not null;
create trigger polls_set_updated_at before update on public.polls
  for each row execute function public.set_updated_at();
create trigger polls_log after insert or update or delete on public.polls
  for each row execute function public.log_row_activity('poll', 'question');

create table public.poll_answers (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls (id) on delete cascade,
  visitor_hash text not null,
  choice uuid,
  author_name text not null default '' check (char_length(author_name) <= 60),
  body text check (char_length(btrim(body)) between 1 and 1000),
  -- A vote counts at once. A written answer waits until the owner has read it.
  status text not null check (status in ('pending', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  constraint poll_answers_vote_or_text check (num_nonnulls(choice, body) = 1),
  unique (poll_id, visitor_hash)
);
create index poll_answers_list_idx on public.poll_answers (poll_id, status, created_at desc, id desc);
create index poll_answers_waiting_idx on public.poll_answers (created_at desc, id desc) where status = 'pending';

-- What visitors have answered keeps its meaning: a poll keeps its kind, and a choice with votes stays.
create function public.keep_answered_poll() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if exists (
    select 1 from public.poll_answers a where a.poll_id = old.id and (
      new.kind <> old.kind
      or (a.choice is not null and not new.choices @> jsonb_build_array(jsonb_build_object('id', a.choice))))
  ) then
    raise exception 'Visitors have already answered' using errcode = '23503';
  end if;
  return new;
end;
$$;
revoke all on function public.keep_answered_poll() from public, anon, authenticated;
create trigger polls_keep_answered before update of kind, choices on public.polls
  for each row execute function public.keep_answered_poll();

alter table public.polls enable row level security;
alter table public.poll_answers enable row level security;
-- Visitors only read through read_poll(), which keeps the votes from those who have not answered.
grant select, insert, update, delete on public.polls to authenticated;
grant select (id, poll_id, choice, author_name, body, status, created_at), update (status), delete
  on public.poll_answers to authenticated;
grant select on public.polls to service_role;
grant select on public.poll_answers to service_role;
create policy "Admins manage their polls" on public.polls for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins manage the answers" on public.poll_answers for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- A published poll as one visitor sees it. The votes are null until that visitor has answered or the poll has ended.
create function public.read_poll(
  p_id uuid, p_visitor uuid default null, p_before timestamptz default null, p_before_id uuid default null
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  poll public.polls;
  own public.poll_answers;
  is_open boolean;
  shows_votes boolean;
begin
  select * into poll from public.polls where id = p_id and status = 'published';
  if not found then
    raise exception 'Poll not found' using errcode = 'P0002';
  end if;
  select * into own from public.poll_answers where poll_id = p_id and visitor_hash = md5(p_visitor::text);
  is_open := poll.ends_at is null or poll.ends_at > now();
  shows_votes := own.id is not null or not is_open;

  return jsonb_build_object(
    'id', poll.id,
    'kind', poll.kind,
    'question', poll.question,
    'note', poll.note,
    'endsAt', poll.ends_at,
    'isOpen', is_open,
    'hasAnswered', own.id is not null,
    'ownChoice', own.choice,
    -- For an open question, only what the owner lets through.
    'total', (select count(*) from public.poll_answers where poll_id = p_id and status = 'published'),
    'choices', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', item->>'id',
        'label', item->>'label',
        'votes', case when shows_votes then (
          select count(*) from public.poll_answers
          where poll_id = p_id and status = 'published' and choice = (item->>'id')::uuid) end
      ) order by place), '[]')
      from jsonb_array_elements(poll.choices) with ordinality as listed (item, place)),
    -- One more than a page of the list holds, so that the reader knows whether there are more.
    'answers', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'author', a.author_name, 'body', a.body, 'createdAt', a.created_at
      ) order by a.created_at desc, a.id desc), '[]')
      from (
        select id, author_name, body, created_at from public.poll_answers
        where poll_id = p_id and status = 'published' and body is not null
          and (p_before is null or (created_at, id) < (p_before, p_before_id))
        order by created_at desc, id desc limit 21
      ) as a)
  );
end;
$$;

-- The polls on Home, or on the page of a project or Journey thread, newest first.
create function public.placed_polls(p_thread uuid default null, p_visitor uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.read_poll(p.id, p_visitor) order by p.created_at desc, p.id), '[]')
  from public.polls p
  where p.status = 'published'
    and case
      when p_thread is null then p.on_home
      else p.thread_id = (select t.id from public.threads t where t.id = p_thread and t.status = 'published')
    end;
$$;

-- Stores the one answer of a visitor. HC001 means that the check for people comes first.
create function public.save_poll_answer(p_id uuid, p_visitor uuid, p_choice uuid, p_name text, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  visitor text := md5(p_visitor::text);
  poll public.polls;
begin
  -- The lock keeps the owner from removing a choice while a vote for it is being stored.
  select * into poll from public.polls where id = p_id and status = 'published' for share;
  if not found then
    raise exception 'Poll not found' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from public.checked_visitors where visitor_hash = visitor and checked_at > now() - interval '1 day'
  ) then
    raise exception 'The check for people comes first' using errcode = 'HC001';
  end if;
  if poll.ends_at <= now() then
    raise exception 'The poll has ended' using errcode = '22023';
  end if;
  if poll.kind = 'choice' and (
    p_choice is null or not poll.choices @> jsonb_build_array(jsonb_build_object('id', p_choice))
  ) or poll.kind = 'question' and p_body is null then
    raise exception 'The answer does not fit the poll' using errcode = '23514';
  end if;

  -- The first answer counts. Sending it again, after a lost reply, changes nothing.
  insert into public.poll_answers (poll_id, visitor_hash, choice, author_name, body, status)
  select p_id, visitor, case when poll.kind = 'choice' then p_choice end,
    case when poll.kind = 'question' then btrim(coalesce(p_name, '')) else '' end,
    case when poll.kind = 'question' then btrim(p_body) end,
    case when poll.kind = 'question' then 'pending' else 'published' end
  on conflict (poll_id, visitor_hash) do nothing;
  return public.read_poll(p_id, p_visitor);
end;
$$;

-- How many have answered each poll, for the owner. Row-level security keeps others out.
create function public.poll_counts() returns table (poll_id uuid, choice uuid, status text, answers bigint)
language sql stable security invoker set search_path = '' as $$
  select a.poll_id, a.choice, a.status, count(*) from public.poll_answers a group by a.poll_id, a.choice, a.status;
$$;

-- Every page, draft and template with a node of this type in its text, each once. Earlier versions are left out.
create function public.article_usage(p_type text)
returns table (node_id text, kind text, item_id uuid, title text, state text)
language sql stable security invoker set search_path = '' as $$
  with places (kind, item_id, title, is_public, document) as (
    select 'project', t.id, t.title, t.status = 'published', t.document
    from public.threads t where t.destination = 'projects'
    union all
    select 'devlog', l.id, l.title, l.status = 'published' and p.status = 'published', l.document
    from public.project_dev_logs l join public.threads p on p.id = l.project_id
    union all
    select 'journey', s.id, s.title,
      e.status = 'published' and s.status = 'published' and t.status = 'published', e.document
    from public.thread_entries e
    join public.thread_subthreads s on s.id = e.subthread_id
    join public.threads t on t.id = s.thread_id
    union all
    select 'news', n.id, n.title, n.status = 'published', n.document from public.manual_news n
    union all
    select i.kind, i.id, coalesce(i.draft->>'title', ''), false, i.draft->'body'
    from public.content_items i where i.draft is not null
    union all
    select 'template', c.id, c.name, false, c.snapshot->'body' from public.content_templates c
  )
  select node.value #>> '{attrs,id}', p.kind, p.item_id,
    -- A page and its draft can have different titles. The public one comes first.
    (array_agg(p.title order by p.is_public desc))[1],
    case
      when bool_or(p.is_public) then 'public'
      when bool_or(i.trashed_at is not null) then 'trashed'
      else 'draft'
    end
  from places p
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(p.document->'content') = 'array' then p.document->'content' else '[]' end) as node
  left join public.content_items i on i.id = p.item_id
  where node.value->>'type' = p_type
  group by 1, p.kind, p.item_id;
$$;

-- As before, and now from the list above.
create or replace function public.shared_block_usage()
returns table (block_id uuid, kind text, item_id uuid, title text, state text)
language sql stable security invoker set search_path = '' as $$
  select b.id, u.kind, u.item_id, u.title, u.state
  from public.article_usage('sharedBlock') u join public.shared_blocks b on b.id::text = u.node_id;
$$;

-- As before, and with the polls that were answered.
alter function public.weekly_summary_due() rename to weekly_feedback_due;
create function public.weekly_summary_due() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select summary || jsonb_build_object('polls', (
    select coalesce(jsonb_agg(to_jsonb(answered) order by answered.answers desc, answered.question), '[]')
    from (
      select p.question, count(*) as answers, count(*) filter (where a.status = 'pending') as waiting
      from public.poll_answers a join public.polls p on p.id = a.poll_id
      where a.status <> 'rejected' and a.created_at <= (summary->>'until')::timestamptz
        and a.created_at > (select n.summarized_until from public.owner_notifications n)
      group by p.id, p.question
    ) as answered))
  from public.weekly_feedback_due() as summary;
$$;

revoke all on function
  public.read_poll(uuid, uuid, timestamptz, uuid),
  public.placed_polls(uuid, uuid),
  public.save_poll_answer(uuid, uuid, uuid, text, text),
  public.poll_counts(),
  public.article_usage(text),
  public.weekly_summary_due()
from public, anon, authenticated;
grant execute on function public.read_poll(uuid, uuid, timestamptz, uuid), public.placed_polls(uuid, uuid)
  to anon, authenticated, service_role;
grant execute on function public.save_poll_answer(uuid, uuid, uuid, text, text), public.weekly_summary_due()
  to service_role;
grant execute on function public.poll_counts(), public.article_usage(text) to authenticated;

notify pgrst, 'reload schema';
commit;
