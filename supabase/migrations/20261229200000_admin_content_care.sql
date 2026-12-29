-- What the owner needs to keep the content in order: deleting from the trash, renaming and sorting
-- categories, earlier addresses of threads, and private notes.
begin;

-- Deletes the live row and the history. Comments, reactions and blocks go with the live row.
-- Row level security decides who may, so a caller without access deletes nothing.
create function public.remove_content(p_kind text, p_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  log_id uuid;
begin
  if p_kind = 'project' then
    -- A dev log that was never published has no row of its own, only a draft that names the project.
    for log_id in
      select l.id from public.project_dev_logs l where l.project_id = p_id
      union
      select i.id from public.content_items i where i.kind = 'devlog' and i.draft->'fields'->>'projectId' = p_id::text
        and not exists (select 1 from public.project_dev_logs l where l.id = i.id)
    loop
      -- The lock waits for a recovery that is under way, and then sees its result.
      perform 1 from public.content_items i where i.id = log_id and i.trashed_at is not null for update;
      if not found then
        raise exception 'The project has dev logs' using errcode = 'CV423';
      end if;
      perform public.remove_content('devlog', log_id);
    end loop;
    delete from public.threads where id = p_id and destination = 'projects';
  elsif p_kind = 'devlog' then
    delete from public.project_dev_logs where id = p_id;
  elsif p_kind = 'journey' then
    delete from public.thread_subthreads where id = p_id;
  else
    delete from public.manual_news where id = p_id;
  end if;
  delete from public.content_events where item_id = p_id;
  delete from public.content_items where id = p_id and kind = p_kind;
end;
$$;

create function public.delete_content(p_kind text, p_id uuid, p_base_version integer)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  item public.content_items := public.lock_content_item(p_kind, p_id, p_base_version);
begin
  if item.trashed_at is null then
    raise exception 'Only an item in the trash can be deleted' using errcode = 'CV424';
  end if;
  perform public.remove_content(p_kind, p_id);
end;
$$;

-- Threads name their category, so they follow when it is renamed.
create policy "Admins change Journey categories" on public.journey_categories for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete unused Journey categories" on public.journey_categories for delete to authenticated
  using ((select public.is_admin()) and not exists (
    select 1 from public.threads t where t.destination = 'journey' and t.category = name
  ));

create function public.rename_category(p_id uuid, p_name text, p_slug text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  old_name text;
begin
  select name into old_name from public.journey_categories where id = p_id for update;
  if not found then raise exception 'Category not found' using errcode = 'P0002'; end if;
  update public.journey_categories set name = p_name, slug = p_slug where id = p_id;
  update public.threads set category = p_name where destination = 'journey' and category = old_name;
end;
$$;

create function public.sort_categories(p_ids uuid[])
returns void language sql security invoker set search_path = '' as $$
  update public.journey_categories c set sort_order = position
  from unnest(p_ids) with ordinality as sorted (id, position) where c.id = sorted.id;
$$;

-- Earlier addresses of journey threads. Those of a project are in content_redirects.
create table public.thread_redirects (
  slug text primary key,
  thread_id uuid not null references public.threads (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index thread_redirects_thread_idx on public.thread_redirects (thread_id);
alter table public.thread_redirects enable row level security;
grant select on public.thread_redirects to anon;
grant select, insert, update, delete on public.thread_redirects to authenticated;
create policy "Admins manage thread redirects" on public.thread_redirects for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Redirects to readable threads" on public.thread_redirects for select to anon, authenticated
  using (exists (select 1 from public.threads t where t.id = thread_id));

create function public.keep_thread_address() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.thread_redirects where slug = new.slug;
  if tg_op = 'UPDATE' and old.status <> 'draft' then
    insert into public.thread_redirects (slug, thread_id) values (old.slug, new.id)
    on conflict (slug) do update set thread_id = excluded.thread_id, created_at = now();
  end if;
  return null;
end;
$$;
create trigger threads_new_address after insert on public.threads
  for each row when (new.destination = 'journey') execute function public.keep_thread_address();
create trigger threads_changed_address after update on public.threads
  for each row when (new.destination = 'journey' and new.slug <> old.slug) execute function public.keep_thread_address();

create table public.admin_notes (
  id uuid primary key,
  text text not null check (char_length(text) <= 10000),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger admin_notes_set_updated_at before update on public.admin_notes
  for each row execute function public.set_updated_at();
alter table public.admin_notes enable row level security;
grant select, insert, update, delete on public.admin_notes to authenticated;
create policy "Admins manage their notes" on public.admin_notes for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on function
  public.remove_content(text, uuid),
  public.delete_content(text, uuid, integer),
  public.rename_category(uuid, text, text),
  public.sort_categories(uuid[]),
  public.keep_thread_address()
from public;
grant execute on function
  public.remove_content(text, uuid),
  public.delete_content(text, uuid, integer),
  public.rename_category(uuid, text, text),
  public.sort_categories(uuid[])
to authenticated;

notify pgrst, 'reload schema';
commit;
