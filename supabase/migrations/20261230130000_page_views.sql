-- How often each public page is opened, counted per day. Nothing about the visitor is stored.
begin;

create table public.page_views (
  day date not null,
  path text not null,
  title text not null,
  views integer not null default 1,
  primary key (day, path)
);
alter table public.page_views enable row level security;
grant select on public.page_views to authenticated;
create policy "Admins read the page views" on public.page_views for select to authenticated
  using ((select public.is_admin()));

-- The days of the owner, not those of the server.
create function public.site_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Stockholm')::date;
$$;

-- The name of a page that visitors can open, or null for any other address.
create function public.public_page_title(p_path text) returns text
language sql stable set search_path = '' as $$
  select title from (values
    ('/', 'Home'), ('/about', 'About'), ('/journey', 'Journey'), ('/projects', 'Projects'),
    ('/experiences', 'Experience'), ('/news', 'News'), ('/contact', 'Contact')
  ) as fixed (path, title) where path = p_path
  union all
  select title from public.threads
  where status = 'published' and destination = 'journey' and '/journey/' || slug = p_path
  union all
  select title from public.threads
  where status = 'published' and destination = 'projects' and '/projects/' || slug = p_path
  union all
  select title || ', dev log' from public.threads
  where status = 'published' and destination = 'projects' and '/projects/' || slug || '/devlog' = p_path
  union all
  select s.title from public.thread_subthreads s join public.threads t on t.id = s.thread_id
  where s.status = 'published' and t.status = 'published' and t.destination = 'journey'
    and '/journey/' || t.slug || '/' || s.slug = p_path
  union all
  select l.title from public.project_dev_logs l join public.threads t on t.id = l.project_id
  where l.status = 'published' and t.status = 'published'
    and '/projects/' || t.slug || '/devlog/' || l.slug = p_path
  union all
  select title from public.manual_news where status = 'published' and '/news/' || slug = p_path
  limit 1;
$$;

-- Counts only pages that exist, so nobody can fill the table with made-up addresses.
create function public.count_page_view(p_path text) returns void
language sql security definer set search_path = '' as $$
  insert into public.page_views as stored (day, path, title)
  select public.site_today(), p_path, page.title
  from (select public.public_page_title(p_path) as title) as page
  where page.title is not null
  on conflict (day, path) do update set views = stored.views + 1, title = excluded.title;
$$;

-- The last p_days days (1 to 365), today included, and how many views there were in as many days before them.
create function public.page_view_summary(p_days integer) returns jsonb
language sql stable set search_path = '' as $$
  with period as (
    select length, public.site_today() - length + 1 as first_day, public.site_today() as last_day
    from (select least(greatest(p_days, 1), 365) as length) as chosen
  ), viewed as (
    select v.* from public.page_views v, period where v.day between first_day and last_day
  )
  select jsonb_build_object(
    'total', (select coalesce(sum(views), 0) from viewed),
    'before', (select coalesce(sum(v.views), 0) from public.page_views v, period
      where v.day between first_day - length and first_day - 1),
    'days', (select jsonb_agg(jsonb_build_object('day', d.day, 'views', d.views) order by d.day) from (
      select first_day + step as day,
        (select coalesce(sum(views), 0) from viewed where viewed.day = first_day + step) as views
      from period, generate_series(0, length - 1) as step
    ) d),
    'pages', (select coalesce(jsonb_agg(p order by p.views desc, p.path), '[]'::jsonb) from (
      select path, (array_agg(title order by day desc))[1] as title, sum(views) as views
      from viewed group by path order by sum(views) desc, path limit 50
    ) p)
  );
$$;

revoke all on function public.site_today(), public.public_page_title(text), public.count_page_view(text),
  public.page_view_summary(integer) from public, anon, authenticated;
grant execute on function public.count_page_view(text) to service_role;
grant execute on function public.site_today(), public.page_view_summary(integer) to authenticated;

notify pgrst, 'reload schema';
commit;
