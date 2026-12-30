-- Counts requests per client address, so the server can refuse too many of one kind.
-- Only the server uses it. The address is stored as a keyed hash.
begin;

create table public.request_limits (
  action text not null check (char_length(action) between 1 and 40),
  client text not null check (client ~ '^[0-9a-f]{64}$'),
  requests integer not null default 1,
  window_ends_at timestamptz not null,
  primary key (action, client)
);
alter table public.request_limits enable row level security;
revoke all on table public.request_limits from anon, authenticated;
grant select, insert, update, delete on table public.request_limits to service_role;

-- Counts one request. Returns whether it is within p_limit for the current period.
create function public.reserve_request(p_action text, p_client text, p_limit integer, p_seconds integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  counted integer;
begin
  delete from public.request_limits where window_ends_at < now() - interval '1 hour';

  insert into public.request_limits as stored (action, client, window_ends_at)
  values (p_action, p_client, now() + make_interval(secs => p_seconds))
  on conflict (action, client) do update set
    requests = case when stored.window_ends_at <= now() then 1 else stored.requests + 1 end,
    window_ends_at = case when stored.window_ends_at <= now() then excluded.window_ends_at else stored.window_ends_at end
  returning requests into counted;

  return counted <= p_limit;
end;
$$;

revoke all on function public.reserve_request(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.reserve_request(text, text, integer, integer) to service_role;

notify pgrst, 'reload schema';
commit;
