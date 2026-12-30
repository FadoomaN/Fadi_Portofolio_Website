-- The owner's order and names for the menu of the website. An empty value means the site's own menu.
begin;

alter table public.site_settings
  drop constraint site_settings_name_check,
  add constraint site_settings_name_check check (name in ('home', 'site', 'pages', 'menu'));

insert into public.site_settings (name, value) values ('menu', '{}');

commit;
