-- The owner's order of the experiences. Moving one is not a change of the others, so the activity log leaves it out.
begin;

create function public.sort_experiences(p_ids uuid[])
returns void language sql security invoker set search_path = '' as $$
  update public.experiences e set sort_order = position
  from unnest(p_ids) with ordinality as sorted (id, position)
  where e.id = sorted.id and e.sort_order <> position;
$$;
revoke all on function public.sort_experiences(uuid[]) from public;
grant execute on function public.sort_experiences(uuid[]) to authenticated;

drop trigger experiences_log on public.experiences;
create trigger experiences_log after insert or delete on public.experiences
  for each row execute function public.log_row_activity('career', 'organization');
create trigger experiences_log_change after update on public.experiences
  for each row when (new.sort_order = old.sort_order)
  execute function public.log_row_activity('career', 'organization');

notify pgrst, 'reload schema';
commit;
