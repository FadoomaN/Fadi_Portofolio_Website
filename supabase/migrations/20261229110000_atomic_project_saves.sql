-- Save a project or a dev log together with its blocks in one transaction.
-- Keys missing from p_fields, and a null p_blocks, leave the stored value alone.
-- SECURITY INVOKER keeps the row level security policies in force.

create function public.save_project(p_id uuid, p_fields jsonb, p_blocks jsonb default null)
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
    or project.project_version is null or project.project_started_on is null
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
    project_team = project.project_team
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

create function public.save_project_dev_log(p_id uuid, p_project_id uuid, p_fields jsonb, p_blocks jsonb default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  log public.project_dev_logs;
  saved_blocks jsonb;
begin
  if not public.is_admin() then
    raise exception 'Admin verification required' using errcode = '42501';
  end if;

  perform 1 from public.threads where id = p_project_id and destination = 'projects';
  if not found then raise exception 'Project not found' using errcode = 'P0002'; end if;

  if p_id is null then
    insert into public.project_dev_logs (project_id, title, slug)
    values (p_project_id, p_fields->>'title', p_fields->>'slug')
    returning * into log;
  else
    select * into log from public.project_dev_logs
    where id = p_id and project_id = p_project_id for update;
    if not found then raise exception 'Dev log not found' using errcode = 'P0002'; end if;
  end if;

  log := jsonb_populate_record(log, p_fields - 'id');

  update public.project_dev_logs set
    title = log.title,
    slug = log.slug,
    entry_date = log.entry_date,
    version = log.version,
    tag = log.tag,
    summary = log.summary,
    content = log.content,
    github_url = log.github_url,
    status = log.status
  where id = log.id
  returning * into log;

  if p_blocks is not null then
    delete from public.project_devlog_blocks where devlog_id = log.id;
    insert into public.project_devlog_blocks (devlog_id, type, sort_order, data)
    select log.id, block->>'type', position - 1, block->'data'
    from jsonb_array_elements(p_blocks) with ordinality as item (block, position);
  end if;

  select coalesce(jsonb_agg(to_jsonb(b) order by b.sort_order), '[]') into saved_blocks
  from public.project_devlog_blocks b where b.devlog_id = log.id;
  return to_jsonb(log) || jsonb_build_object('blocks', saved_blocks);
end;
$$;

revoke all on function public.save_project(uuid, jsonb, jsonb) from public, anon;
revoke all on function public.save_project_dev_log(uuid, uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_project(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.save_project_dev_log(uuid, uuid, jsonb, jsonb) to authenticated;
notify pgrst, 'reload schema';
