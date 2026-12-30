-- Pieces of an article that are written once and shown on several pages.
begin;

create table public.shared_blocks (
  id uuid primary key,
  name text not null unique check (char_length(name) between 1 and 80),
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger shared_blocks_set_updated_at before update on public.shared_blocks
  for each row execute function public.set_updated_at();
create trigger shared_blocks_log after insert or update or delete on public.shared_blocks
  for each row execute function public.log_row_activity('block', 'name');
alter table public.shared_blocks enable row level security;
-- The name and the dates are for the owner only.
grant select (id, document) on public.shared_blocks to anon;
grant select, insert, update, delete on public.shared_blocks to authenticated;
create policy "Admins manage their blocks" on public.shared_blocks for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- An article holds blocks at its top level only.
create function public.shows_block(p_document jsonb, p_block uuid) returns boolean
language sql immutable set search_path = '' as $$
  select p_document @> jsonb_build_object('content', jsonb_build_array(
    jsonb_build_object('type', 'sharedBlock', 'attrs', jsonb_build_object('id', p_block))));
$$;
revoke all on function public.shows_block(jsonb, uuid) from public;
grant execute on function public.shows_block(jsonb, uuid) to anon, authenticated;

-- A block that only drafts use stays private. The policies of the four tables also apply here,
-- so a page counts only when this visitor may read it.
create policy "Visitors read blocks on public pages" on public.shared_blocks for select to anon, authenticated
  using (
    exists (select 1 from public.threads t where t.status = 'published' and public.shows_block(t.document, shared_blocks.id))
    or exists (select 1 from public.project_dev_logs l where l.status = 'published' and public.shows_block(l.document, shared_blocks.id))
    or exists (select 1 from public.thread_entries e where e.status = 'published' and public.shows_block(e.document, shared_blocks.id))
    or exists (select 1 from public.manual_news n where n.status = 'published' and public.shows_block(n.document, shared_blocks.id))
  );

-- Every page, draft and template that shows a block, each once. Earlier versions are left out.
create function public.shared_block_usage()
returns table (block_id uuid, kind text, item_id uuid, title text, state text)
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
  select b.id, p.kind, p.item_id,
    -- A page and its draft can have different titles. The public one comes first.
    (array_agg(p.title order by p.is_public desc))[1],
    case
      when bool_or(p.is_public) then 'public'
      when bool_or(i.trashed_at is not null) then 'trashed'
      else 'draft'
    end
  from places p
  join public.shared_blocks b on public.shows_block(p.document, b.id)
  left join public.content_items i on i.id = p.item_id
  group by b.id, p.kind, p.item_id;
$$;
revoke all on function public.shared_block_usage() from public;
grant execute on function public.shared_block_usage() to authenticated;

-- As before, and also the images in blocks, so that they are not deleted by mistake.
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
    select 'live', 'block', b.id, b.name, to_jsonb(b) from public.shared_blocks b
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
