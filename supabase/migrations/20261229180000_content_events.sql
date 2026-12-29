-- When each item was first published, and which later edits the owner shared as an update. A list of
-- what is new needs fixed dates: updated_at moves with every small correction.
begin;

create table public.content_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('project', 'devlog', 'news', 'journey')),
  -- The ID of the live row. Titles and addresses are read from there.
  item_id uuid not null,
  event text not null check (event in ('published', 'updated')),
  happened_at timestamptz not null default now()
);
create unique index content_events_first_idx on public.content_events (item_id) where event = 'published';
create index content_events_newest_idx on public.content_events (happened_at desc, id);
create index content_events_item_idx on public.content_events (item_id);
alter table public.content_events enable row level security;
grant select on public.content_events to anon;
grant select, insert, update, delete on public.content_events to authenticated;
create policy "Admins manage content events" on public.content_events for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- The policies of those tables decide, so an unpublished item disappears here as well.
create policy "Events of readable items" on public.content_events for select to anon, authenticated
  using (
    exists (select 1 from public.threads t where t.id = item_id)
    or exists (select 1 from public.thread_subthreads s where s.id = item_id)
    or exists (select 1 from public.project_dev_logs l where l.id = item_id)
    or exists (select 1 from public.manual_news n where n.id = item_id)
  );

-- Content from before this table gets the best date there is. A date without a time counts as noon in Sweden.
insert into public.content_events (kind, item_id, event, happened_at)
select 'project', id, 'published', created_at from public.threads where destination = 'projects' and status <> 'draft'
union all
select 'devlog', id, 'published', (entry_date + time '12:00') at time zone 'Europe/Stockholm'
from public.project_dev_logs where status <> 'draft'
union all
select 'news', id, 'published', published_at from public.manual_news where status <> 'draft'
union all
select 'journey', s.id, 'published',
  coalesce((select (min(e.published_on) + time '12:00') at time zone 'Europe/Stockholm'
    from public.thread_entries e where e.subthread_id = s.id), s.created_at)
from public.thread_subthreads s where s.status <> 'draft';

-- publish_content sets published_at, in the same transaction as the live row.
create function public.record_first_publication() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.content_events (kind, item_id, event, happened_at)
  values (new.kind, new.id, 'published', new.published_at)
  on conflict (item_id) where event = 'published' do nothing;
  return null;
end;
$$;
create trigger content_items_first_publication after update on public.content_items
  for each row when (new.published_at is not null and new.published_at is distinct from old.published_at)
  execute function public.record_first_publication();
revoke all on function public.record_first_publication() from public;

-- Publishes an edit and shares it as an update. The first publication is news already.
create function public.publish_content_update(
  p_kind text, p_id uuid, p_base_version integer, p_snapshot jsonb, p_fields jsonb, p_document jsonb,
  p_replaced jsonb default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  was_published boolean := exists (select 1 from public.content_events where item_id = p_id and event = 'published');
  saved jsonb := public.publish_content(p_kind, p_id, p_base_version, p_snapshot, p_fields, p_document, p_replaced);
begin
  if was_published then
    insert into public.content_events (kind, item_id, event) values (p_kind, p_id, 'updated');
  end if;
  return saved;
end;
$$;
revoke all on function public.publish_content_update(text, uuid, integer, jsonb, jsonb, jsonb, jsonb) from public;
grant execute on function public.publish_content_update(text, uuid, integer, jsonb, jsonb, jsonb, jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
