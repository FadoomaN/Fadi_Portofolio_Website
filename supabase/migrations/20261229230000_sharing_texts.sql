-- The title and description that search engines and shared links show for an item. Empty means its own.
begin;

alter table public.threads
  add column share_title text not null default '' check (char_length(share_title) <= 70),
  add column share_description text not null default '' check (char_length(share_description) <= 200);
alter table public.thread_subthreads
  add column share_title text not null default '' check (char_length(share_title) <= 70),
  add column share_description text not null default '' check (char_length(share_description) <= 200);
alter table public.project_dev_logs
  add column share_title text not null default '' check (char_length(share_title) <= 70),
  add column share_description text not null default '' check (char_length(share_description) <= 200);
alter table public.manual_news
  add column share_title text not null default '' check (char_length(share_title) <= 70),
  add column share_description text not null default '' check (char_length(share_description) <= 200);

-- The function until now keeps its work under a new name. Everything that publishes goes through the new one.
alter function public.publish_content(text, uuid, integer, jsonb, jsonb, jsonb, jsonb) rename to put_content_live;

create function public.publish_content(
  p_kind text, p_id uuid, p_base_version integer, p_snapshot jsonb, p_fields jsonb, p_document jsonb,
  p_replaced jsonb default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  saved jsonb := public.put_content_live(
    p_kind, p_id, p_base_version, p_snapshot, p_fields, p_document, p_replaced);
  live_table text := case p_kind
    when 'project' then 'threads'
    when 'journey' then 'thread_subthreads'
    when 'devlog' then 'project_dev_logs'
    else 'manual_news'
  end;
begin
  execute format('update public.%I set share_title = $1, share_description = $2 where id = $3', live_table)
  using coalesce(p_fields->>'share_title', ''), coalesce(p_fields->>'share_description', ''), p_id;
  return saved;
end;
$$;
revoke all on function public.publish_content(text, uuid, integer, jsonb, jsonb, jsonb, jsonb) from public;
grant execute on function public.publish_content(text, uuid, integer, jsonb, jsonb, jsonb, jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
