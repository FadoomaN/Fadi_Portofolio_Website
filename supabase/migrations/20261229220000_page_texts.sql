-- The owner's own words on the public pages. An empty value means that the site uses its own.
begin;

alter table public.site_settings
  drop constraint site_settings_name_check,
  add constraint site_settings_name_check check (name in ('home', 'site', 'pages'));

insert into public.site_settings (name, value) values ('pages', '{}');

commit;
