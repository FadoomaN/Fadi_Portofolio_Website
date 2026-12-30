-- What is new on the site: every public project, dev log, release, story and news post once, at its latest event.
-- With p_items only those, for what the owner has pinned.
begin;

create function public.public_updates(
  p_kinds text[] default null, p_items uuid[] default null, p_limit integer default 10, p_page integer default 1
)
returns jsonb language sql stable set search_path = '' as $$
  with latest as (
    select distinct on (item_id) item_id, kind, event, happened_at from public.content_events
    where (p_kinds is null or kind = any (p_kinds)) and (p_items is null or item_id = any (p_items))
    order by item_id, happened_at desc, event desc
  ), listed as (
    select e.*, false as is_release, p.project_version as version, p.title, '/projects/' || p.slug as path,
      null as parent_title, null as parent_path, p.description as summary, p.document, null as body,
      p.cover_media_reference as cover, p.cover_alt as alt, p.cover_position_x as x, p.cover_position_y as y
    from latest e join public.threads p on p.id = e.item_id
    where e.kind = 'project' and p.status = 'published'
    union all
    select e.*, l.kind = 'release', l.version, l.title, '/projects/' || p.slug || '/devlog/' || l.slug,
      p.title, '/projects/' || p.slug, l.summary, l.document, l.content, null, null, null, null
    from latest e join public.project_dev_logs l on l.id = e.item_id join public.threads p on p.id = l.project_id
    where e.kind = 'devlog' and l.status = 'published' and p.status = 'published'
    union all
    select e.*, false, null, s.title, '/journey/' || t.slug || '/' || s.slug,
      t.title, '/journey/' || t.slug, s.description, story.document, story.content,
      s.cover_media_reference, s.cover_alt, s.cover_position_x, s.cover_position_y
    from latest e join public.thread_subthreads s on s.id = e.item_id join public.threads t on t.id = s.thread_id
    left join public.thread_entries story on story.subthread_id = s.id and story.status = 'published'
    where e.kind = 'journey' and s.status = 'published' and t.status = 'published'
    union all
    select e.*, false, null, n.title, '/news/' || n.slug, null, null, n.summary, n.document, n.body,
      n.media_reference, n.media_alt, n.media_position_x, n.media_position_y
    from latest e join public.manual_news n on n.id = e.item_id
    where e.kind = 'news' and n.status = 'published'
  )
  select jsonb_build_object(
    'total', (select count(*) from listed),
    'updates', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', item_id, 'kind', kind, 'isRelease', is_release, 'version', version, 'event', event,
        'happenedAt', happened_at, 'title', title, 'path', path,
        'parent', case when parent_path is not null
          then jsonb_build_object('title', parent_title, 'path', parent_path) end,
        'summary', summary,
        -- For an excerpt when nobody wrote a summary.
        'document', case when summary = '' then document end,
        'body', case when summary = '' and document is null then body end,
        'image', case when cover <> ''
          then jsonb_build_object('src', cover, 'alt', coalesce(alt, ''), 'focalX', x, 'focalY', y)
          else public.first_image(document) end
      ) order by happened_at desc, item_id), '[]')
      from (select * from listed order by happened_at desc, item_id limit p_limit offset (p_page - 1) * p_limit) shown)
  );
$$;
revoke all on function public.public_updates(text[], uuid[], integer, integer) from public;
grant execute on function public.public_updates(text[], uuid[], integer, integer) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
