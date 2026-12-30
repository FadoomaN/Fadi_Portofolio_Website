-- A project is a thread of dev logs and releases. A release is a dev log with a version and a list of what
-- changed, so it has the same drafts, history, schedule, trash and addresses.
begin;

alter table public.project_dev_logs
  add column kind text not null default 'log' check (kind in ('log', 'release')),
  add column changes jsonb not null default '[]'
    check (jsonb_typeof(changes) = 'array' and jsonb_array_length(changes) <= 40),
  add constraint project_dev_logs_release_version_check check (kind = 'log' or btrim(coalesce(version, '')) <> '');
create index project_dev_logs_releases_idx on public.project_dev_logs (project_id, entry_date desc, created_at desc)
  where status = 'published' and kind = 'release';

-- As before, and without requiring a version: that comes from the latest release.
create or replace function public.save_project(p_id uuid, p_fields jsonb, p_blocks jsonb default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  project public.threads;
begin
  if not public.is_admin() then
    raise exception 'Admin verification required' using errcode = '42501';
  end if;

  if p_id is null then
    insert into public.threads (title, slug, destination, created_by)
    values (p_fields->>'title', p_fields->>'slug', 'projects', (select auth.uid()))
    returning * into project;
  else
    select * into project from public.threads
    where id = p_id and destination = 'projects' for update;
    if not found then raise exception 'Project not found' using errcode = 'P0002'; end if;
  end if;

  project := jsonb_populate_record(project, p_fields - 'id');

  if project.status = 'published' and (
    project.description = '' or project.category = '' or cardinality(project.tags) = 0
    or project.project_started_on is null
  ) then
    raise exception 'Project is not ready to publish' using errcode = '22023';
  end if;

  update public.threads set
    title = project.title,
    slug = project.slug,
    category = project.category,
    description = project.description,
    cover_media_reference = project.cover_media_reference,
    cover_position_x = project.cover_position_x,
    cover_position_y = project.cover_position_y,
    tags = project.tags,
    status = project.status,
    featured = project.featured,
    sort_order = project.sort_order,
    github_url = project.github_url,
    live_url = project.live_url,
    project_version = project.project_version,
    project_started_on = project.project_started_on,
    project_progress = project.project_progress,
    project_repository = project.project_repository,
    project_license = project.project_license,
    project_milestone = project.project_milestone,
    project_team = project.project_team,
    project_stage = project.project_stage
  where id = project.id
  returning * into project;

  if p_blocks is not null then
    delete from public.project_blocks where project_id = project.id;
    insert into public.project_blocks (project_id, type, sort_order, data)
    select project.id, block->>'type', position - 1, block->'data'
    from jsonb_array_elements(p_blocks) with ordinality as item (block, position);
  end if;

  return to_jsonb(project);
end;
$$;

-- As before, and with the kind and the changes of a dev log.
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
  execute format('update public.%I set share_title = $1, share_description = $2 where id = $3', live_table)
  using coalesce(p_fields->>'share_title', ''), coalesce(p_fields->>'share_description', ''), p_id;
  return saved;
end;
$$;

-- The first image in a text, for lists.
create function public.first_image(p_document jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'src', image->>'src', 'alt', coalesce(image->>'alt', ''),
    'focalX', coalesce(image->'focalX', '50'), 'focalY', coalesce(image->'focalY', '50'))
  from (select jsonb_path_query_first(p_document, '$.content[*] ? (@.type == "image").attrs') as image) as found
  where image->>'src' <> '';
$$;

-- When visitors could first read an item. The entry date of a dev log has no time and can be set back.
create function public.first_published_at(p_item uuid) returns timestamptz
language sql stable set search_path = '' as $$
  select happened_at from public.content_events where item_id = p_item and event = 'published';
$$;

-- One page of a project's entries, newest first. Visitors get what the policies let them read.
create function public.project_entries(
  p_project uuid, p_kind text default null, p_limit integer default 20, p_page integer default 1
) returns jsonb language sql stable set search_path = '' as $$
  with chosen as (
    select * from public.project_dev_logs
    where project_id = p_project and status = 'published' and (p_kind is null or kind = p_kind)
  )
  select jsonb_build_object(
    'total', (select count(*) from chosen),
    'entries', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'kind', kind, 'slug', slug, 'title', title, 'date', entry_date, 'version', version, 'tag', tag,
        'summary', summary, 'githubUrl', github_url, 'changes', changes,
        'publishedAt', public.first_published_at(id), 'image', public.first_image(document)
      ) order by entry_date desc, created_at desc, id desc), '[]')
      from (
        select * from chosen order by entry_date desc, created_at desc, id desc
        limit p_limit offset (p_page - 1) * p_limit
      ) as shown)
  );
$$;

-- How far each project has come: how many entries it has, and its latest ones.
create function public.project_progress(p_projects uuid[]) returns table (
  project_id uuid, logs bigint, releases bigint, latest_release jsonb, latest_entry jsonb
) language sql stable set search_path = '' as $$
  select project.id,
    (select count(*) from public.project_dev_logs l
      where l.project_id = project.id and l.status = 'published' and l.kind = 'log'),
    (select count(*) from public.project_dev_logs l
      where l.project_id = project.id and l.status = 'published' and l.kind = 'release'),
    (select jsonb_build_object('slug', l.slug, 'title', l.title, 'version', l.version, 'date', l.entry_date)
      from public.project_dev_logs l
      where l.project_id = project.id and l.status = 'published' and l.kind = 'release'
      order by l.entry_date desc, l.created_at desc, l.id desc limit 1),
    (select jsonb_build_object('slug', l.slug, 'title', l.title, 'kind', l.kind, 'version', l.version,
        'date', l.entry_date, 'publishedAt', public.first_published_at(l.id))
      from public.project_dev_logs l
      where l.project_id = project.id and l.status = 'published'
      order by l.entry_date desc, l.created_at desc, l.id desc limit 1)
  from unnest(p_projects) as project (id);
$$;

-- The entries right after and right before one, in the order of the project.
create function public.project_entry_neighbours(p_entry uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'newer', (select jsonb_build_object('slug', n.slug, 'title', n.title, 'kind', n.kind)
      from public.project_dev_logs n where n.project_id = this.project_id and n.status = 'published'
        and (n.entry_date, n.created_at, n.id) > (this.entry_date, this.created_at, this.id)
      order by n.entry_date, n.created_at, n.id limit 1),
    'older', (select jsonb_build_object('slug', o.slug, 'title', o.title, 'kind', o.kind)
      from public.project_dev_logs o where o.project_id = this.project_id and o.status = 'published'
        and (o.entry_date, o.created_at, o.id) < (this.entry_date, this.created_at, this.id)
      order by o.entry_date desc, o.created_at desc, o.id desc limit 1)
  )
  from public.project_dev_logs this where this.id = p_entry;
$$;

revoke all on function public.first_image(jsonb), public.first_published_at(uuid), public.project_entries(uuid, text, integer, integer),
  public.project_progress(uuid[]), public.project_entry_neighbours(uuid) from public;
grant execute on function public.first_image(jsonb), public.first_published_at(uuid), public.project_entries(uuid, text, integer, integer),
  public.project_progress(uuid[]), public.project_entry_neighbours(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
