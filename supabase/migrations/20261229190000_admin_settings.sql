-- What the owner can set without changing code: homepage, site details, project stage, and images with a
-- focal point for the profile and career. Also which comments the owner has seen.
begin;

create table public.site_settings (
  name text primary key check (name in ('home', 'site')),
  value jsonb not null check (jsonb_typeof(value) = 'object'),
  updated_at timestamptz not null default now()
);
insert into public.site_settings (name, value) values
  ('home', '{"now": "", "pinned": [], "sections": []}'),
  ('site', '{"title": "", "description": "", "image": null, "announcement": null}');
create trigger site_settings_set_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();
alter table public.site_settings enable row level security;
grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;
create policy "Anyone can read site settings" on public.site_settings for select to anon, authenticated using (true);
create policy "Admins change site settings" on public.site_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- The version that is live now reads portrait_object_position, so the server keeps writing it.
alter table public.site_profile
  add column portrait_focal_x smallint not null default 50 check (portrait_focal_x between 0 and 100),
  add column portrait_focal_y smallint not null default 50 check (portrait_focal_y between 0 and 100);
update public.site_profile set portrait_focal_y = case portrait_object_position when 'top' then 0 when 'bottom' then 100 else 50 end
where portrait_object_position <> 'center';

alter table public.experiences
  add column image_reference text,
  add column image_alt text not null default '' check (char_length(image_alt) <= 300),
  add column image_focal_x smallint not null default 50 check (image_focal_x between 0 and 100),
  add column image_focal_y smallint not null default 50 check (image_focal_y between 0 and 100);

alter table public.threads add column project_stage text
  check (project_stage in ('idea', 'building', 'released', 'paused', 'finished'));

-- Empty until the owner has seen the comment in the admin panel.
alter table public.entry_comments add column seen_at timestamptz;
create index entry_comments_unseen_idx on public.entry_comments (created_at desc) where seen_at is null;
-- Visitors can read updated_at. It must not tell them when the owner read their comment.
drop trigger entry_comments_set_updated_at on public.entry_comments;
create trigger entry_comments_set_updated_at before update on public.entry_comments
  for each row when ((new.author_name, new.body, new.status) is distinct from (old.author_name, old.body, old.status))
  execute function public.set_updated_at();
grant select (seen_at), update (seen_at) on public.entry_comments to authenticated;

-- The same as before, with the stage.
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

-- The same as before, with the settings.
create or replace function public.media_usage()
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
    select 'live', 'settings', null, case w.name when 'home' then 'Homepage' else 'Site settings' end, w.value from public.site_settings w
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

-- Saves About only when nobody saved since p_updated_at. The lock holds until the end of the transaction.
create function public.save_about_version(p_intro text, p_sections jsonb, p_updated_at timestamptz)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  current_version timestamptz;
begin
  select updated_at into current_version from public.about_content where id = 1 for update;
  if current_version is distinct from p_updated_at then
    raise exception 'Saved somewhere else since' using errcode = 'CV409';
  end if;
  return public.save_about(p_intro, p_sections);
end;
$$;
revoke all on function public.save_about_version(text, jsonb, timestamptz) from public;
grant execute on function public.save_about_version(text, jsonb, timestamptz) to authenticated;

notify pgrst, 'reload schema';
commit;
