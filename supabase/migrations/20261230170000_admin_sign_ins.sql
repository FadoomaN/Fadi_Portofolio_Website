-- Every sign-in to the admin, so that the owner gets a mail about it. Kept for 90 days.
begin;

create table public.admin_sign_ins (
  -- The session of Supabase that the sign-in started.
  session_id uuid primary key,
  signed_in_at timestamptz not null default now(),
  -- False while only the password was right.
  has_code boolean not null,
  address text,
  place text,
  browser text,
  -- True when the website reported the address and browser. Supabase only knows the server for those sign-ins.
  seen_by_site boolean not null default false,
  -- Empty until the owner has been told.
  mailed_at timestamptz
);
create index admin_sign_ins_latest_idx on public.admin_sign_ins (signed_in_at desc);
alter table public.admin_sign_ins enable row level security;
grant select on public.admin_sign_ins to authenticated;
grant select, insert, update, delete on public.admin_sign_ins to service_role;
create policy "Admins read their sign-ins" on public.admin_sign_ins for select to authenticated
  using ((select public.is_admin()));

-- Those who are signed in already are not new.
insert into public.admin_sign_ins (session_id, signed_in_at, has_code, address, browser, mailed_at)
select s.id, coalesce(s.created_at, now()), s.aal::text = 'aal2', host(s.ip), left(s.user_agent, 400), now()
from auth.sessions s join public.admin_users a on a.user_id = s.user_id;

-- What Supabase knows about a session. Reaching the code is a new event, so it is reported again.
create function public.note_session(p_id uuid, p_user uuid, p_has_code boolean, p_address inet, p_browser text)
returns void language sql security definer set search_path = '' as $$
  insert into public.admin_sign_ins as known (session_id, has_code, address, browser)
  select p_id, p_has_code, host(p_address), left(p_browser, 400)
  from public.admin_users a where a.user_id = p_user
  on conflict (session_id) do update set has_code = true, signed_in_at = now(), mailed_at = null
  where excluded.has_code and not known.has_code;
$$;

-- What the website knows. It replaces the address and browser that Supabase saw.
create function public.record_sign_in(p_session uuid, p_has_code boolean, p_address text, p_browser text)
returns void language sql security invoker set search_path = '' as $$
  insert into public.admin_sign_ins as known (session_id, has_code, address, browser, seen_by_site)
  values (p_session, p_has_code, p_address, p_browser, true)
  on conflict (session_id) do update set
    has_code = known.has_code or excluded.has_code,
    signed_in_at = case when excluded.has_code and not known.has_code then now() else known.signed_in_at end,
    mailed_at = case when excluded.has_code and not known.has_code then null else known.mailed_at end,
    address = excluded.address, browser = excluded.browser, place = null, seen_by_site = true
  where not known.seen_by_site or (excluded.has_code and not known.has_code);
$$;

-- Records a sign-in in the moment it happens, also when it lasts only a second or does not use the website.
-- Nothing in here may stop somebody from signing in, so every error is only a warning.
create function public.watch_session() returns trigger
language plpgsql security definer set search_path = '' set lock_timeout = '2s' as $$
begin
  perform public.note_session(new.id, new.user_id, new.aal::text = 'aal2', new.ip, new.user_agent);
  return null;
exception when others then
  raise warning 'A sign-in could not be recorded: %', sqlstate;
  return null;
end;
$$;

-- To undo: drop trigger admin_sign_ins_watch on auth.sessions. Without it, find_sign_ins() still finds longer sessions.
do $$
begin
  create trigger admin_sign_ins_watch after insert or update of aal on auth.sessions
    for each row execute function public.watch_session();
exception when insufficient_privilege then
  raise warning 'Supabase does not allow a trigger on auth.sessions';
end;
$$;

-- Adds the sessions that were missed, and forgets the old ones.
create function public.find_sign_ins()
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.note_session(s.id, s.user_id, s.aal::text = 'aal2', s.ip, s.user_agent) from auth.sessions s;

  delete from public.admin_sign_ins i
  where i.signed_in_at < now() - interval '90 days'
    and not exists (select 1 from auth.sessions s where s.id = i.session_id);
end;
$$;

revoke all on function
  public.note_session(uuid, uuid, boolean, inet, text),
  public.watch_session()
from public, anon, authenticated, service_role;
revoke all on function
  public.record_sign_in(uuid, boolean, text, text),
  public.find_sign_ins()
from public, anon, authenticated;
grant execute on function
  public.record_sign_in(uuid, boolean, text, text),
  public.find_sign_ins()
to service_role;

notify pgrst, 'reload schema';
commit;
