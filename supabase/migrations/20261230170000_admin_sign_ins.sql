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

-- The first call is the right password and the second the right code. Later ones change nothing.
create function public.record_sign_in(p_session uuid, p_has_code boolean, p_address text, p_browser text)
returns void language sql security invoker set search_path = '' as $$
  insert into public.admin_sign_ins as known (session_id, has_code, address, browser)
  values (p_session, p_has_code, p_address, p_browser)
  on conflict (session_id) do update set
    has_code = true, signed_in_at = now(), mailed_at = null, place = null,
    address = excluded.address, browser = excluded.browser
  where excluded.has_code and not known.has_code;
$$;

-- Adds the sessions that the website did not see, with what Supabase knows about them, and forgets the old ones.
create function public.find_sign_ins()
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.admin_sign_ins as known (session_id, has_code, address, browser)
  select s.id, s.aal::text = 'aal2', host(s.ip), left(s.user_agent, 400)
  from auth.sessions s join public.admin_users a on a.user_id = s.user_id
  on conflict (session_id) do update set has_code = true, signed_in_at = now(), mailed_at = null
  where excluded.has_code and not known.has_code;

  delete from public.admin_sign_ins i
  where i.signed_in_at < now() - interval '90 days'
    and not exists (select 1 from auth.sessions s where s.id = i.session_id);
end;
$$;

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
