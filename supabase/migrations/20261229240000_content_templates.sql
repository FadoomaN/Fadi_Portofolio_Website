-- Items that the owner saved to start new ones from.
begin;

create table public.content_templates (
  id uuid primary key,
  kind text not null check (kind in ('journey', 'project', 'devlog', 'news')),
  name text not null check (char_length(name) between 1 and 80),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger content_templates_set_updated_at before update on public.content_templates
  for each row execute function public.set_updated_at();
alter table public.content_templates enable row level security;
grant select, insert, update, delete on public.content_templates to authenticated;
create policy "Admins manage their templates" on public.content_templates for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- As before, and also the images in templates, so that they are not deleted by mistake.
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
    select 'draft', 'template', e.id, e.name, to_jsonb(e) from public.content_templates e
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

notify pgrst, 'reload schema';
commit;
