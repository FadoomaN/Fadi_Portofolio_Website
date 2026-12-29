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

-- Every place that names an uploaded file. The state says whether visitors or a draft depend on it,
-- or only an earlier version. An unpublished item counts as live, because it can return as it was.
create function public.media_usage()
returns table (path text, state text, kind text, item_id uuid, title text)
language sql stable security invoker set search_path = '' as $$
  with places (state, kind, item_id, title, content) as (
    select 'live', case t.destination when 'projects' then 'project' else 'thread' end, t.id, t.title,
      concat_ws(' ', t.cover_media_reference, t.document::text,
        (select string_agg(b.data::text, ' ') from public.project_blocks b where b.project_id = t.id))
    from public.threads t
    union all
    select 'live', 'journey', s.id, s.title,
      concat_ws(' ', s.cover_media_reference,
        (select string_agg(concat_ws(' ', e.content, e.document::text), ' ')
         from public.thread_entries e where e.subthread_id = s.id),
        (select string_agg(m.media_reference, ' ')
         from public.thread_media m join public.thread_entries e on e.id = m.entry_id where e.subthread_id = s.id))
    from public.thread_subthreads s
    union all
    select 'live', 'devlog', l.id, l.title,
      concat_ws(' ', l.media::text, l.content, l.document::text,
        (select string_agg(b.data::text, ' ') from public.project_devlog_blocks b where b.devlog_id = l.id))
    from public.project_dev_logs l
    union all
    select 'live', 'news', n.id, n.title, concat_ws(' ', n.media_reference, n.body, n.document::text)
    from public.manual_news n
    union all
    select 'live', 'profile', null, 'Profile', to_jsonb(p)::text from public.site_profile p
    union all
    select 'live', 'about', null, 'About', to_jsonb(a)::text from public.about_content a
    union all
    select 'live', 'about', null, 'About', to_jsonb(a)::text from public.about_sections a
    union all
    select 'draft', i.kind, i.id, coalesce(i.draft->>'title', ''), i.draft::text
    from public.content_items i where i.draft is not null
    union all
    select 'history', i.kind, i.id, coalesce(r.snapshot->>'title', ''), r.snapshot::text
    from public.content_revisions r join public.content_items i on i.id = r.item_id
  )
  select distinct found.parts[1], places.state, places.kind, places.item_id, places.title
  from places
  cross join lateral regexp_matches(
    places.content, '/storage/v1/object/public/media/([A-Za-z0-9._/-]+)', 'g'
  ) as found (parts);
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
