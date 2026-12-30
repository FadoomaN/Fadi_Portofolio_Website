-- A record of every uploaded image, and a way to find out where each one is used.
-- Files stay where they are. Content keeps naming an image by its address.
begin;

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  -- The name of the file in the media bucket. The address follows from it.
  path text not null unique,
  name text not null default '' check (char_length(name) <= 200),
  alt text not null default '' check (char_length(alt) <= 300),
  type text not null,
  bytes integer not null check (bytes >= 0),
  -- Unknown for files from before this table.
  width integer check (width > 0),
  height integer check (height > 0),
  created_at timestamptz not null default now()
);
create index media_assets_newest_idx on public.media_assets (created_at desc, id);
alter table public.media_assets enable row level security;
grant select, insert, update, delete on public.media_assets to authenticated;
create policy "Admins manage media assets" on public.media_assets for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

insert into public.media_assets (path, type, bytes, created_at)
select name, coalesce(metadata->>'mimetype', 'application/octet-stream'),
  coalesce((metadata->>'size')::integer, 0), coalesce(created_at, now())
from storage.objects where bucket_id = 'media' and name is not null
on conflict (path) do nothing;

-- Every place that names an uploaded file. Whole rows are searched, so a new column is covered too, and
-- a doubtful match counts as a use, because deleting a file is final. The state says whether a live item
-- or a draft depends on it, or only an earlier version. An unpublished item counts as live, because it
-- can return as it was. The kind `archive` is content from the tables before the thread model.
create function public.media_usage()
returns table (path text, state text, kind text, item_id uuid, title text)
language sql stable security invoker set search_path = '' as $$
  with places (state, kind, item_id, title, content) as (
    select 'live', case t.destination when 'projects' then 'project' else 'thread' end, t.id, t.title, to_jsonb(t)
    from public.threads t
    union all
    select 'live', case t.destination when 'projects' then 'project' else 'thread' end, t.id, t.title, to_jsonb(b)
    from public.project_blocks b join public.threads t on t.id = b.project_id
    union all
    select 'live', 'journey', s.id, s.title, to_jsonb(s) from public.thread_subthreads s
    union all
    select 'live', case when s.id is null then 'thread' else 'journey' end, coalesce(s.id, t.id), coalesce(s.title, t.title),
      jsonb_build_array(to_jsonb(e), (select jsonb_agg(to_jsonb(m)) from public.thread_media m where m.entry_id = e.id))
    from public.thread_entries e
    join public.threads t on t.id = e.thread_id
    left join public.thread_subthreads s on s.id = e.subthread_id
    union all
    select 'live', 'devlog', l.id, l.title,
      jsonb_build_array(to_jsonb(l), (select jsonb_agg(to_jsonb(b)) from public.project_devlog_blocks b where b.devlog_id = l.id))
    from public.project_dev_logs l
    union all
    select 'live', 'news', n.id, n.title, to_jsonb(n) from public.manual_news n
    union all
    select 'live', 'career', x.id, x.organization, to_jsonb(x) from public.experiences x
    union all
    select 'live', 'profile', null, 'Profile', to_jsonb(p) from public.site_profile p
    union all
    select 'live', 'about', null, 'About', to_jsonb(a) from public.about_content a
    union all
    select 'live', 'about', null, 'About', to_jsonb(a) from public.about_sections a
    union all
    select 'live', 'footer', null, 'Footer', to_jsonb(f) from public.site_footer_settings f
    union all
    select 'live', 'contact', null, 'Contact details', to_jsonb(c) from public.public_contact_settings c
    union all
    select 'live', 'archive', o.id, o.title, to_jsonb(o) from public.journey_threads o
    union all
    select 'live', 'archive', o.id, o.title, to_jsonb(o) from public.journey_updates o
    union all
    select 'live', 'archive', o.id, o.title, to_jsonb(o) from public.projects o
    union all
    select 'live', 'archive', o.id, o.title, to_jsonb(o) from public.project_updates o
    union all
    select 'live', 'archive', null, o.name, to_jsonb(o) from public.journey_categories o
    union all
    select 'draft', i.kind, i.id, coalesce(i.draft->>'title', ''), i.draft
    from public.content_items i where i.draft is not null
    union all
    select 'history', i.kind, i.id, coalesce(r.snapshot->>'title', ''), r.snapshot
    from public.content_revisions r join public.content_items i on i.id = r.item_id
  ), texts as materialized (
    select p.state, p.kind, p.item_id, p.title, p.content::text as content from places p
  )
  select distinct m.path, t.state, t.kind, t.item_id, t.title
  from public.media_assets m
  join texts t on case
    when m.path ~ '^[A-Za-z0-9._/-]+$' then strpos(t.content, '/' || m.path) > 0 or strpos(t.content, '"' || m.path) > 0
    -- An address can write characters such as spaces in another way, so those match anything.
    else t.content like '%' || regexp_replace(m.path, '[^A-Za-z0-9./-]+', '%', 'g') || '%'
  end;
$$;
revoke all on function public.media_usage() from public;
grant execute on function public.media_usage() to authenticated;

-- The feed on the home page keeps its own copy of a cover address. It must not show a missing image.
create function public.clear_activity_media() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.journey_activity set media_reference = null
  where right(media_reference, char_length(old.path) + 1) = '/' || old.path;
  return null;
end;
$$;
create trigger media_assets_clear_activity after delete on public.media_assets
  for each row execute function public.clear_activity_media();
revoke all on function public.clear_activity_media() from public;

notify pgrst, 'reload schema';
commit;
