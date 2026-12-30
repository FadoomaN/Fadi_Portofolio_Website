-- Drafts, history, trash and address redirects for projects, dev logs and news.
-- A draft lives only in content_items. Publishing copies it to the live table in one transaction.
begin;

create table public.content_items (
  id uuid primary key,
  kind text not null check (kind in ('project', 'devlog', 'news')),
  -- Goes up with every successful write. Writers name the version they started from.
  version integer not null default 0,
  draft jsonb,
  published_at timestamptz,
  trashed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger content_items_set_updated_at before update on public.content_items
  for each row execute function public.set_updated_at();

create table public.content_revisions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.content_items (id) on delete cascade,
  state text not null check (state in ('published', 'set_aside')),
  snapshot jsonb not null,
  created_at timestamptz not null default clock_timestamp()
);
create index content_revisions_item_idx on public.content_revisions (item_id, state, created_at desc);

-- Earlier addresses of live items. The scope is the project of a dev log, and zero otherwise.
create table public.content_redirects (
  kind text not null check (kind in ('project', 'devlog', 'news')),
  scope uuid not null default '00000000-0000-0000-0000-000000000000',
  slug text not null,
  item_id uuid not null references public.content_items (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (kind, scope, slug)
);
create index content_redirects_item_idx on public.content_redirects (item_id);

alter table public.threads
  add column document jsonb,
  add column cover_alt text not null default '' check (char_length(cover_alt) <= 300);
alter table public.project_dev_logs
  add column document jsonb,
  drop constraint project_dev_logs_status_check,
  add constraint project_dev_logs_status_check check (status in ('draft', 'published', 'archived'));
-- Every existing post is public, and so is one saved by the previous application version.
alter table public.manual_news
  add column document jsonb,
  add column status text not null default 'published' check (status in ('published', 'archived')),
  add column summary text not null default '' check (char_length(summary) <= 1000),
  add column media_position_x smallint not null default 50 check (media_position_x between 0 and 100),
  add column media_position_y smallint not null default 50 check (media_position_y between 0 and 100);

alter table public.content_items enable row level security;
alter table public.content_revisions enable row level security;
alter table public.content_redirects enable row level security;
grant select, insert, update, delete
  on public.content_items, public.content_revisions, public.content_redirects to authenticated;
grant select on public.content_redirects to anon;
create policy "Admins manage content items" on public.content_items for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins manage content revisions" on public.content_revisions for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins manage content redirects" on public.content_redirects for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- The inner queries follow the reader's own access, so an unpublished item has no public redirect.
create policy "Redirects to readable items" on public.content_redirects for select to anon, authenticated
  using (
    exists (select 1 from public.threads t where t.id = item_id)
    or exists (select 1 from public.project_dev_logs l where l.id = item_id)
    or exists (select 1 from public.manual_news n where n.id = item_id)
  );

drop policy "Anyone can read news" on public.manual_news;
create policy "Anyone can read published news" on public.manual_news for select to anon, authenticated
  using (status = 'published');

-- The earlier editors save blocks or body text. The page must then show those, not an older document.
create function public.clear_project_document() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  update public.threads set document = null where id = coalesce(new.project_id, old.project_id) and document is not null;
  return null;
end;
$$;
create trigger project_blocks_clear_document after insert or delete on public.project_blocks
  for each row execute function public.clear_project_document();

create function public.clear_dev_log_document() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  update public.project_dev_logs set document = null where id = coalesce(new.devlog_id, old.devlog_id) and document is not null;
  return null;
end;
$$;
create trigger project_devlog_blocks_clear_document after insert or delete on public.project_devlog_blocks
  for each row execute function public.clear_dev_log_document();

create function public.clear_news_document() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.document := null;
  return new;
end;
$$;
create trigger manual_news_clear_document before update on public.manual_news
  for each row when (new.body is distinct from old.body and new.document is not distinct from old.document)
  execute function public.clear_news_document();

revoke all on function public.clear_project_document(), public.clear_dev_log_document(),
  public.clear_news_document() from public;

-- Locks an item for a write and checks that the writer saw its latest version.
-- A null version skips that check. CV409 means that someone saved in between.
create function public.lock_content_item(p_kind text, p_id uuid, p_base_version integer)
returns public.content_items language plpgsql security invoker set search_path = '' as $$
declare
  item public.content_items;
begin
  if not public.is_admin() then
    raise exception 'Admin verification required' using errcode = '42501';
  end if;
  insert into public.content_items (id, kind) values (p_id, p_kind) on conflict (id) do nothing;
  select * into item from public.content_items where id = p_id for update;
  if item.kind <> p_kind then
    raise exception 'Item not found' using errcode = 'P0002';
  end if;
  if item.version <> p_base_version then
    raise exception 'The item has changed' using errcode = 'CV409';
  end if;
  return item;
end;
$$;

create function public.save_content_draft(p_kind text, p_id uuid, p_base_version integer, p_snapshot jsonb)
returns public.content_items language plpgsql security invoker set search_path = '' as $$
declare
  item public.content_items := public.lock_content_item(p_kind, p_id, p_base_version);
begin
  if item.trashed_at is not null then
    raise exception 'Recover the item before editing it' using errcode = '22023';
  end if;
  update public.content_items set draft = p_snapshot, version = version + 1
  where id = p_id returning * into item;
  return item;
end;
$$;

create function public.discard_content_draft(p_kind text, p_id uuid, p_base_version integer)
returns public.content_items language plpgsql security invoker set search_path = '' as $$
declare
  item public.content_items := public.lock_content_item(p_kind, p_id, p_base_version);
begin
  update public.content_items set draft = null, version = version + 1
  where id = p_id returning * into item;
  return item;
end;
$$;

-- Adds a revision and keeps the newest 30 published and 10 set-aside ones.
create function public.add_content_revision(p_id uuid, p_state text, p_snapshot jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  added uuid;
begin
  insert into public.content_revisions (item_id, state, snapshot)
  values (p_id, p_state, p_snapshot) returning id into added;
  delete from public.content_revisions where id in (
    select id from public.content_revisions where item_id = p_id and state = p_state
    order by created_at desc, id
    offset case p_state when 'published' then 30 else 10 end
  );
  return added;
end;
$$;

create function public.set_content_aside(p_kind text, p_id uuid, p_snapshot jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
begin
  perform public.lock_content_item(p_kind, p_id, null);
  return public.add_content_revision(p_id, 'set_aside', p_snapshot);
end;
$$;

-- p_fields holds the columns of the live table; p_snapshot is what the owner sees in the history.
create function public.publish_content(
  p_kind text, p_id uuid, p_base_version integer, p_snapshot jsonb, p_fields jsonb, p_document jsonb
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  item public.content_items := public.lock_content_item(p_kind, p_id, p_base_version);
  fields jsonb := p_fields || '{"status": "published"}';
  item_scope uuid := '00000000-0000-0000-0000-000000000000';
  old_slug text;
  old_status text;
  new_slug text := p_fields->>'slug';
  post public.manual_news;
begin
  if item.trashed_at is not null then
    raise exception 'Recover the item before publishing it' using errcode = '22023';
  end if;

  if p_kind = 'project' then
    select slug, status into old_slug, old_status from public.threads where id = p_id;
    if not found then
      insert into public.threads (id, title, slug, destination, created_by)
      values (p_id, p_fields->>'title', new_slug, 'projects', (select auth.uid()));
    end if;
    perform public.save_project(p_id, fields, null);
    update public.threads set document = p_document, cover_alt = coalesce(p_fields->>'cover_alt', '')
    where id = p_id;

  elsif p_kind = 'devlog' then
    item_scope := (p_fields->>'project_id')::uuid;
    select slug, status into old_slug, old_status from public.project_dev_logs where id = p_id;
    if not found then
      insert into public.project_dev_logs (id, project_id, title, slug)
      values (p_id, item_scope, p_fields->>'title', new_slug);
    end if;
    perform public.save_project_dev_log(p_id, item_scope, fields - 'project_id', null);
    update public.project_dev_logs set document = p_document where id = p_id;

  else
    select * into post from public.manual_news where id = p_id for update;
    old_slug := post.slug;
    old_status := post.status;
    insert into public.manual_news (id, title, slug) values (p_id, p_fields->>'title', new_slug)
    on conflict (id) do nothing;
    select * into post from public.manual_news where id = p_id;
    post := jsonb_populate_record(post, fields - 'id');
    update public.manual_news set
      title = post.title,
      slug = post.slug,
      summary = post.summary,
      media_reference = post.media_reference,
      media_alt = post.media_alt,
      media_position_x = post.media_position_x,
      media_position_y = post.media_position_y,
      status = post.status,
      document = p_document
    where id = p_id;
  end if;

  delete from public.content_redirects where kind = p_kind and scope = item_scope and slug = new_slug;
  if old_slug <> new_slug and old_status <> 'draft' then
    insert into public.content_redirects (kind, scope, slug, item_id)
    values (p_kind, item_scope, old_slug, p_id)
    on conflict (kind, scope, slug) do update set item_id = excluded.item_id, created_at = now();
  else
    old_slug := null;
  end if;

  perform public.add_content_revision(p_id, 'published', p_snapshot);
  update public.content_items set draft = null, version = version + 1, published_at = now()
  where id = p_id returning * into item;
  return jsonb_build_object(
    'version', item.version, 'liveAt', item.published_at, 'slug', new_slug, 'redirectedFrom', old_slug
  );
end;
$$;

-- Takes an item off the public site. Returns whether it has a live row.
create function public.archive_live_content(p_kind text, p_id uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_kind = 'project' then
    update public.threads set status = 'archived' where id = p_id and destination = 'projects';
  elsif p_kind = 'devlog' then
    update public.project_dev_logs set status = 'archived' where id = p_id;
  else
    update public.manual_news set status = 'archived' where id = p_id;
  end if;
  return found;
end;
$$;

create function public.unpublish_content(p_kind text, p_id uuid, p_base_version integer)
returns public.content_items language plpgsql security invoker set search_path = '' as $$
declare
  item public.content_items := public.lock_content_item(p_kind, p_id, p_base_version);
begin
  if not public.archive_live_content(p_kind, p_id) then
    raise exception 'Item not found' using errcode = 'P0002';
  end if;
  update public.content_items set version = version + 1 where id = p_id returning * into item;
  return item;
end;
$$;

create function public.trash_content(p_kind text, p_id uuid, p_base_version integer)
returns public.content_items language plpgsql security invoker set search_path = '' as $$
declare
  item public.content_items := public.lock_content_item(p_kind, p_id, p_base_version);
begin
  if not public.archive_live_content(p_kind, p_id) and item.version = 0 then
    raise exception 'Item not found' using errcode = 'P0002';
  end if;
  update public.content_items set trashed_at = coalesce(trashed_at, now()), version = version + 1
  where id = p_id returning * into item;
  return item;
end;
$$;

create function public.recover_content(p_kind text, p_id uuid, p_base_version integer)
returns public.content_items language plpgsql security invoker set search_path = '' as $$
declare
  item public.content_items := public.lock_content_item(p_kind, p_id, p_base_version);
begin
  update public.content_items set trashed_at = null, version = version + 1
  where id = p_id returning * into item;
  return item;
end;
$$;

revoke all on function
  public.lock_content_item(text, uuid, integer),
  public.save_content_draft(text, uuid, integer, jsonb),
  public.discard_content_draft(text, uuid, integer),
  public.add_content_revision(uuid, text, jsonb),
  public.set_content_aside(text, uuid, jsonb),
  public.publish_content(text, uuid, integer, jsonb, jsonb, jsonb),
  public.archive_live_content(text, uuid),
  public.unpublish_content(text, uuid, integer),
  public.trash_content(text, uuid, integer),
  public.recover_content(text, uuid, integer)
from public;
grant execute on function
  public.lock_content_item(text, uuid, integer),
  public.save_content_draft(text, uuid, integer, jsonb),
  public.discard_content_draft(text, uuid, integer),
  public.add_content_revision(uuid, text, jsonb),
  public.set_content_aside(text, uuid, jsonb),
  public.publish_content(text, uuid, integer, jsonb, jsonb, jsonb),
  public.archive_live_content(text, uuid),
  public.unpublish_content(text, uuid, integer),
  public.trash_content(text, uuid, integer),
  public.recover_content(text, uuid, integer)
to authenticated;

notify pgrst, 'reload schema';
commit;
