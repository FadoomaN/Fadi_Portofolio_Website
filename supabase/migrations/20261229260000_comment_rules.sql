-- Comments that wait until the owner has read them. The rules are private, so that nobody can write around them.
begin;

create table public.comment_rules (
  id smallint primary key default 1 check (id = 1),
  hold_all boolean not null default false,
  hold_links boolean not null default false,
  words text[] not null default '{}' check (cardinality(words) <= 200),
  updated_at timestamptz not null default now()
);
insert into public.comment_rules default values;
create trigger comment_rules_set_updated_at before update on public.comment_rules
  for each row execute function public.set_updated_at();
create trigger comment_rules_log after update on public.comment_rules
  for each row execute function public.log_row_activity('comment-rules');
alter table public.comment_rules enable row level security;
grant select, update on public.comment_rules to authenticated;
grant select on public.comment_rules to service_role;
create policy "Admins manage the comment rules" on public.comment_rules for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- As before, and a comment that is held keeps the status "pending". The version that is live now sends no p_held.
drop function public.publish_checked_comment(uuid, uuid, text, text, uuid);
create function public.publish_checked_comment(
  p_entry uuid, p_visitor uuid, p_name text, p_body text, p_request uuid, p_held boolean default false
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  visitor text := md5(p_visitor::text);
  is_waiting boolean;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Server only' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(visitor, 0));

  select status = 'pending' into is_waiting from public.entry_comments
  where visitor_hash = visitor and request_id = p_request and entry_id = p_entry;
  if not found then
    if exists (
      select 1 from public.entry_comments where visitor_hash = visitor
        and lower(btrim(body)) = lower(btrim(p_body)) and created_at > now() - interval '1 day'
    ) then
      raise exception 'This comment was already posted' using errcode = '22023';
    end if;
    perform public.internal_submit_entry_feedback(p_entry, p_visitor, 'comment', 0, p_name, p_body, p_request);
    if not p_held then
      update public.entry_comments set status = 'published'
      where entry_id = p_entry and visitor_hash = visitor and request_id = p_request;
    end if;
    is_waiting := p_held;
  end if;
  return public.get_entry_feedback(p_entry, p_visitor) || jsonb_build_object('held', is_waiting);
end;
$$;
revoke all on function public.publish_checked_comment(uuid, uuid, text, text, uuid, boolean)
from public, anon, authenticated;
grant execute on function public.publish_checked_comment(uuid, uuid, text, text, uuid, boolean) to service_role;

notify pgrst, 'reload schema';
commit;
