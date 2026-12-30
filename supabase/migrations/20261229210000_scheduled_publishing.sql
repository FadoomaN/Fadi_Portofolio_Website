-- Publishes at a chosen time, and empties the trash after 30 days. The database does both by itself with
-- the pg_cron extension, so the site needs no other service.
begin;

-- What will be published is worked out and tested when the owner chooses the time.
create table public.content_schedule (
  item_id uuid primary key references public.content_items (id) on delete cascade,
  publish_at timestamptz not null,
  is_update boolean not null default false,
  -- The arguments of publish_content.
  base_version integer not null,
  snapshot jsonb not null,
  fields jsonb not null,
  document jsonb not null,
  replaced jsonb,
  scheduled_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The error code of an attempt that failed. The item is not tried again.
  failure text,
  created_at timestamptz not null default now()
);
create index content_schedule_due_idx on public.content_schedule (publish_at) where failure is null;
create index content_schedule_owner_idx on public.content_schedule (scheduled_by);
alter table public.content_schedule enable row level security;
grant select, insert, delete on public.content_schedule to authenticated;
create policy "Admins manage the schedule" on public.content_schedule for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- A scheduled item stays as it is until its time, or until the owner cancels.
create function public.protect_scheduled_item() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if exists (select 1 from public.content_schedule where item_id = new.id and failure is null) then
    raise exception 'The item is scheduled' using errcode = 'CV425';
  end if;
  delete from public.content_schedule where item_id = new.id;
  return new;
end;
$$;
create trigger content_items_scheduled before update on public.content_items
  for each row when (new.version <> old.version) execute function public.protect_scheduled_item();

create function public.publish_scheduled_item(p_kind text, p_schedule public.content_schedule)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_schedule.is_update then
    perform public.publish_content_update(p_kind, p_schedule.item_id, p_schedule.base_version,
      p_schedule.snapshot, p_schedule.fields, p_schedule.document, p_schedule.replaced);
  else
    perform public.publish_content(p_kind, p_schedule.item_id, p_schedule.base_version,
      p_schedule.snapshot, p_schedule.fields, p_schedule.document, p_schedule.replaced);
  end if;
end;
$$;

create function public.schedule_content(
  p_kind text, p_id uuid, p_base_version integer, p_snapshot jsonb, p_fields jsonb, p_document jsonb,
  p_replaced jsonb, p_publish_at timestamptz, p_is_update boolean
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  schedule public.content_schedule;
begin
  perform public.lock_content_item(p_kind, p_id, p_base_version);
  delete from public.content_schedule where item_id = p_id;
  insert into public.content_schedule (item_id, publish_at, is_update, base_version, snapshot, fields, document, replaced)
  values (p_id, p_publish_at, p_is_update, p_base_version, p_snapshot, p_fields, p_document, p_replaced)
  returning * into schedule;

  -- Publishes and takes it back, so that a problem such as a used address is known now.
  begin
    delete from public.content_schedule where item_id = p_id;
    perform public.publish_scheduled_item(p_kind, schedule);
    raise exception 'Only a test' using errcode = 'CV000';
  exception when sqlstate 'CV000' then null;
  end;
end;
$$;

-- Runs as the database owner. Each item is published in the name of the owner who scheduled it, and
-- is_admin() still checks that this user is an administrator. No API role may call this function.
create function public.publish_due_content()
returns void language plpgsql security invoker set search_path = '' as $$
declare
  schedule public.content_schedule;
  item_kind text;
begin
  for schedule in
    select * from public.content_schedule where publish_at <= now() and failure is null
    order by publish_at for update skip locked
  loop
    begin
      perform set_config('request.jwt.claims',
        json_build_object('sub', schedule.scheduled_by, 'role', 'authenticated', 'aal', 'aal2')::text, true);
      select kind into item_kind from public.content_items where id = schedule.item_id;
      delete from public.content_schedule where item_id = schedule.item_id;
      perform public.publish_scheduled_item(item_kind, schedule);
    exception when others then
      update public.content_schedule set failure = sqlstate where item_id = schedule.item_id;
    end;
  end loop;
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Deletes what has been in the trash for 30 days. Projects come last, after their dev logs.
create function public.purge_trash()
returns void language plpgsql security invoker set search_path = '' as $$
declare
  item public.content_items;
begin
  for item in
    select * from public.content_items where trashed_at < now() - interval '30 days' order by kind = 'project'
    for update skip locked -- An item that is being recovered right now stays.
  loop
    begin
      perform public.remove_content(item.kind, item.id);
    exception when sqlstate 'CV423' then null; -- A project whose dev logs are not in the trash stays.
    end;
  end loop;
end;
$$;

-- When the last run was, for the diagnostics page. Null when the jobs are not set up.
create function public.last_schedule_run()
returns timestamptz language plpgsql stable security definer set search_path = '' as $$
declare
  last_run timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Admin verification required' using errcode = '42501';
  end if;
  if to_regclass('cron.job_run_details') is null then return null; end if;
  execute $query$
    select max(d.start_time) from cron.job_run_details d join cron.job j using (jobid)
    where j.jobname = 'publish-due-content' and j.active and d.status = 'succeeded'
  $query$ into last_run;
  return last_run;
end;
$$;

revoke all on function
  public.protect_scheduled_item(),
  public.publish_scheduled_item(text, public.content_schedule),
  public.schedule_content(text, uuid, integer, jsonb, jsonb, jsonb, jsonb, timestamptz, boolean),
  public.publish_due_content(),
  public.purge_trash(),
  public.last_schedule_run()
from public, anon, authenticated, service_role;
grant execute on function
  public.publish_scheduled_item(text, public.content_schedule),
  public.schedule_content(text, uuid, integer, jsonb, jsonb, jsonb, jsonb, timestamptz, boolean),
  public.last_schedule_run()
to authenticated;

-- The databases of the tests have no pg_cron. The diagnostics page shows whether the jobs run.
do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('publish-due-content', '* * * * *', 'select public.publish_due_content()');
    perform cron.schedule('purge-trash', '20 3 * * *', 'select public.purge_trash()');
    perform cron.schedule('purge-job-history', '30 3 * * *',
      $job$delete from cron.job_run_details where end_time < now() - interval '7 days'$job$);
  end if;
end;
$$;

notify pgrst, 'reload schema';
commit;
