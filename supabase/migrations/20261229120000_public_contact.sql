-- The contact page reads its details from one function, which applies the
-- visibility switches. The settings table itself is for the admin panel.
create function public.get_public_contact()
returns table (email text, phone_number text, github_url text, linkedin_url text, cv_url text)
language sql stable security definer set search_path = '' as $$
  select
    case when show_email then settings.email end,
    case when show_phone then settings.phone_number end,
    settings.github_url, settings.linkedin_url, settings.cv_url
  from public.public_contact_settings settings
  where settings.id = 1;
$$;

revoke all on function public.get_public_contact() from public;
grant execute on function public.get_public_contact() to anon, authenticated;

drop policy "Anyone can read public contact" on public.public_contact_settings;
revoke all on table public.public_contact_settings from anon, authenticated;
grant select, insert, update on table public.public_contact_settings to authenticated;

notify pgrst, 'reload schema';
