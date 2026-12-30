-- Where the site writes to the owner. site_settings can be read by everyone, so the address has its own table.
begin;

create table public.owner_notifications (
  id smallint primary key default 1 check (id = 1),
  -- Without an address, mail goes to the one in the server's settings.
  email text check (char_length(email) between 3 and 254),
  weekly_summary boolean not null default true,
  -- The address before a change, until it has been told. Empty is the one in the server's settings.
  earlier_email text,
  tell_earlier boolean not null default false,
  -- The weekly summary starts where the last one ended.
  summarized_until timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.owner_notifications default values;
-- Sending a summary is not a change that the owner's form has to know about.
create trigger owner_notifications_set_updated_at before update of email, weekly_summary on public.owner_notifications
  for each row execute function public.set_updated_at();
create trigger owner_notifications_log after update of email, weekly_summary on public.owner_notifications
  for each row execute function public.log_row_activity('notifications');

-- In the database, so that no way of changing the address leaves it out. Of several changes, the first counts.
create function public.remember_earlier_address() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if not old.tell_earlier then
    new.earlier_email := old.email;
    new.tell_earlier := true;
  end if;
  return new;
end;
$$;
revoke all on function public.remember_earlier_address() from public, anon, authenticated, service_role;
create trigger owner_notifications_remember before update of email on public.owner_notifications
  for each row when (new.email is distinct from old.email) execute function public.remember_earlier_address();

-- The first summary after a break covers the days since it was turned on, not the whole break.
create function public.restart_weekly_summary() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.summarized_until := now();
  return new;
end;
$$;
revoke all on function public.restart_weekly_summary() from public, anon, authenticated, service_role;
create trigger owner_notifications_restart before update of weekly_summary on public.owner_notifications
  for each row when (new.weekly_summary and not old.weekly_summary) execute function public.restart_weekly_summary();

alter table public.owner_notifications enable row level security;
grant select, update (email, weekly_summary) on public.owner_notifications to authenticated;
grant select, update on public.owner_notifications to service_role;
create policy "Admins manage their notifications" on public.owner_notifications for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- When mail with a fixed rhythm was last due: every day, or every Monday, at 08:00 Swedish time.
create function public.latest_mailing_time(p_frequency text) returns timestamptz
language sql stable security invoker set search_path = '' as $$
  select (
    date_trunc(case p_frequency when 'daily' then 'day' else 'week' end,
      now() at time zone 'Europe/Stockholm' - interval '8 hours') + interval '8 hours'
  ) at time zone 'Europe/Stockholm';
$$;
revoke all on function public.latest_mailing_time(text) from public, anon, authenticated;
grant execute on function public.latest_mailing_time(text) to service_role;

-- What visitors did up to the latest Monday at 08:00 Swedish time, or null when that week is already summarized
-- or the owner wants no summary. The end is a fixed moment, so asking again gives the same answer.
create function public.weekly_summary_due() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with period as (
    select n.summarized_until as since, monday.until
    from public.owner_notifications n, public.latest_mailing_time('weekly') as monday (until)
    where n.weekly_summary and n.summarized_until < monday.until
  ), feedback as (
    select r.entry_id, r.value = 1 as is_like, r.value = -1 as is_dislike, false as is_comment, false as is_waiting
    from public.entry_reactions r, period
    where r.updated_at > period.since and r.updated_at <= period.until
    union all
    select c.entry_id, false, false, true, c.status = 'pending'
    from public.entry_comments c, period
    where c.created_at > period.since and c.created_at <= period.until and c.status in ('published', 'pending')
  ), pages as (
    select coalesce(s.title, e.title) as title,
      count(*) filter (where is_like) as likes,
      count(*) filter (where is_dislike) as dislikes,
      count(*) filter (where is_comment) as comments,
      count(*) filter (where is_waiting) as waiting
    from feedback f
    join public.thread_entries e on e.id = f.entry_id
    left join public.thread_subthreads s on s.id = e.subthread_id
    group by e.id, s.title, e.title
  )
  select jsonb_build_object('until', until, 'pages', (
    select coalesce(jsonb_agg(to_jsonb(p) order by p.comments desc, p.likes desc, p.title), '[]') from pages p
  )) from period;
$$;
revoke all on function public.weekly_summary_due() from public, anon, authenticated;
grant execute on function public.weekly_summary_due() to service_role;

notify pgrst, 'reload schema';
commit;
