-- The newsletter: who gets it, what was sent, and which news goes out by itself.
begin;

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (char_length(email) between 3 and 254 and email = lower(email)),
  -- Whoever has it can confirm and leave, so it is only in the mails to this address.
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- When the mail with the link was last sent.
  asked_at timestamptz not null default now(),
  -- Empty until the person has opened the link. Nobody gets a newsletter before that.
  confirmed_at timestamptz
);

create table public.newsletters (
  id uuid primary key default gen_random_uuid(),
  -- News is put together by the site. An own letter is written by the owner.
  is_news boolean not null default false,
  subject text not null check (char_length(subject) between 1 and 150),
  body text not null check (char_length(body) between 1 and 20000),
  status text not null default 'draft' check (status in ('draft', 'sending', 'sent')),
  recipients integer not null default 0,
  sent integer not null default 0,
  refused integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz
);
create trigger newsletters_set_updated_at before update of subject, body, status on public.newsletters
  for each row execute function public.set_updated_at();
-- The log knows "published" from a status that these rows do not have, so a sent letter is "changed".
create trigger newsletters_log after insert or delete or update of subject, body on public.newsletters
  for each row execute function public.log_row_activity('newsletter', 'subject');

create table public.newsletter_deliveries (
  newsletter_id uuid not null references public.newsletters (id) on delete cascade,
  subscriber_id uuid not null references public.newsletter_subscribers (id) on delete cascade,
  -- Empty until the mail service has answered.
  handled_at timestamptz,
  primary key (newsletter_id, subscriber_id)
);
create index newsletter_deliveries_subscriber_idx on public.newsletter_deliveries (subscriber_id);
create index newsletter_deliveries_handled_idx on public.newsletter_deliveries (handled_at);

create table public.newsletter_settings (
  id smallint primary key default 1 check (id = 1),
  frequency text not null default 'weekly' check (frequency in ('off', 'daily', 'weekly')),
  -- News from before this moment was sent, or is not meant to be.
  news_until timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.newsletter_settings default values;
create trigger newsletter_settings_set_updated_at before update of frequency on public.newsletter_settings
  for each row execute function public.set_updated_at();
create trigger newsletter_settings_log after update of frequency on public.newsletter_settings
  for each row execute function public.log_row_activity('newsletter-settings');

-- Turning the news on again does not send what happened while it was off.
create function public.restart_news() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.news_until := now();
  return new;
end;
$$;
create trigger newsletter_settings_restart before update of frequency on public.newsletter_settings
  for each row when (old.frequency = 'off' and new.frequency <> 'off') execute function public.restart_news();

alter table public.newsletter_subscribers enable row level security;
alter table public.newsletters enable row level security;
alter table public.newsletter_deliveries enable row level security;
alter table public.newsletter_settings enable row level security;
grant select, insert, update, delete on
  public.newsletter_subscribers, public.newsletters, public.newsletter_deliveries, public.newsletter_settings
  to service_role;
-- The owner sees the addresses, but not the tokens.
grant select (id, email, created_at, asked_at, confirmed_at), delete on public.newsletter_subscribers to authenticated;
grant select, insert (id, subject, body), update (subject, body), delete on public.newsletters to authenticated;
grant select on public.newsletter_deliveries to authenticated;
grant select, update (frequency) on public.newsletter_settings to authenticated;
create policy "Admins manage subscribers" on public.newsletter_subscribers for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins read newsletters" on public.newsletters for select to authenticated
  using ((select public.is_admin()));
create policy "Admins write newsletters" on public.newsletters for insert to authenticated
  with check ((select public.is_admin()));
-- What has been sent stays as it was sent.
create policy "Admins change drafts" on public.newsletters for update to authenticated
  using ((select public.is_admin()) and status = 'draft') with check ((select public.is_admin()));
create policy "Admins delete drafts" on public.newsletters for delete to authenticated
  using ((select public.is_admin()) and status = 'draft');
create policy "Admins read deliveries" on public.newsletter_deliveries for select to authenticated
  using ((select public.is_admin()));
create policy "Admins manage the newsletter" on public.newsletter_settings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Returns the token for the mail with the link, or null when no mail should be sent: the person subscribes
-- already, or was asked today. Each token is one mail, and the day has only so many of them for everyone.
create function public.request_subscription(p_email text, p_daily_limit integer) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  everyone constant text := repeat('0', 64);
  asked uuid;
begin
  -- The same answer for every address, so that a full day does not tell who subscribes.
  if exists (select 1 from public.request_limits
    where action = 'confirmation' and client = everyone and window_ends_at > now() and requests >= p_daily_limit) then
    raise exception 'Too many requests today' using errcode = 'P0001';
  end if;
  insert into public.newsletter_subscribers as known (email) values (lower(p_email))
  on conflict (email) do update set asked_at = now()
  where known.confirmed_at is null and known.asked_at < now() - interval '1 day'
  returning known.token into asked;
  if asked is not null and not public.reserve_request('confirmation', everyone, p_daily_limit, 86400) then
    raise exception 'Too many requests today' using errcode = 'P0001';
  end if;
  return asked;
end;
$$;

-- The mail promises that an address without a confirmation is gone within a week.
create function public.forget_unconfirmed() returns void
language sql security invoker set search_path = '' as $$
  delete from public.newsletter_subscribers where confirmed_at is null and asked_at < now() - interval '6 days 23 hours';
$$;

-- Everyone who has confirmed gets this letter. Later subscribers do not.
create function public.start_newsletter(p_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  readers integer;
begin
  insert into public.newsletter_deliveries (newsletter_id, subscriber_id)
  select p_id, s.id from public.newsletter_subscribers s where s.confirmed_at is not null;
  get diagnostics readers = row_count;
  update public.newsletters set status = 'sending', recipients = readers, started_at = now() where id = p_id;
end;
$$;

-- Sends the draft as the owner last saw it. Returns false when it was changed, sent or deleted since.
create function public.send_newsletter(p_id uuid, p_updated_at timestamptz) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admin verification required' using errcode = '42501';
  end if;
  perform 1 from public.newsletters
  where id = p_id and status = 'draft' and updated_at = p_updated_at for update;
  if not found then return false; end if;
  perform public.start_newsletter(p_id);
  return true;
end;
$$;

-- The time between the last news and the latest mailing time, or null when nothing is due.
create function public.news_due() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('since', s.news_until, 'until', latest.time)
  from public.newsletter_settings s, public.latest_mailing_time(s.frequency) as latest (time)
  where s.frequency <> 'off' and s.news_until < latest.time;
$$;

-- Writes the news and moves the time forward together, so that the same news never goes out twice.
create function public.send_news(p_until timestamptz, p_subject text, p_body text) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  letter uuid;
begin
  update public.newsletter_settings set news_until = p_until where news_until < p_until;
  if not found or p_body is null
    or not exists (select 1 from public.newsletter_subscribers where confirmed_at is not null) then return; end if;
  insert into public.newsletters (is_news, subject, body) values (true, p_subject, p_body) returning id into letter;
  perform public.start_newsletter(letter);
end;
$$;

-- The mails to send now, oldest letter first, as many as the day still allows. The mail service counts days in UTC.
create function public.next_deliveries(p_daily_limit integer)
returns table (newsletter_id uuid, subscriber_id uuid, email text, token uuid, subject text, body text)
language sql stable security invoker set search_path = '' as $$
  select n.id, s.id, s.email, s.token, n.subject, n.body
  from public.newsletter_deliveries d
  join public.newsletters n on n.id = d.newsletter_id
  join public.newsletter_subscribers s on s.id = d.subscriber_id
  where d.handled_at is null and n.status = 'sending'
  order by n.started_at, n.id, s.id
  limit greatest(0, p_daily_limit - (
    select count(*) from public.newsletter_deliveries
    where handled_at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC'));
$$;

create function public.finish_delivery(p_newsletter uuid, p_subscriber uuid, p_refused boolean) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.newsletter_deliveries set handled_at = now()
  where newsletter_id = p_newsletter and subscriber_id = p_subscriber and handled_at is null;
  -- Someone who left while their mail was sent has no row any more, and still got it.
  update public.newsletters set
    sent = sent + case when p_refused then 0 else 1 end,
    refused = refused + case when p_refused then 1 else 0 end
  where id = p_newsletter;
end;
$$;

create function public.finish_newsletters() returns void
language sql security invoker set search_path = '' as $$
  update public.newsletters n set status = 'sent'
  where n.status = 'sending' and not exists (
    select 1 from public.newsletter_deliveries d where d.newsletter_id = n.id and d.handled_at is null);
$$;

revoke all on function
  public.restart_news(),
  public.request_subscription(text, integer),
  public.forget_unconfirmed(),
  public.start_newsletter(uuid),
  public.send_newsletter(uuid, timestamptz),
  public.news_due(),
  public.send_news(timestamptz, text, text),
  public.next_deliveries(integer),
  public.finish_delivery(uuid, uuid, boolean),
  public.finish_newsletters()
from public, anon, authenticated;
revoke all on function public.restart_news() from service_role;
grant execute on function public.send_newsletter(uuid, timestamptz) to authenticated;
grant execute on function
  public.request_subscription(text, integer),
  public.forget_unconfirmed(),
  public.start_newsletter(uuid),
  public.news_due(),
  public.send_news(timestamptz, text, text),
  public.next_deliveries(integer),
  public.finish_delivery(uuid, uuid, boolean),
  public.finish_newsletters()
to service_role;

notify pgrst, 'reload schema';
commit;
