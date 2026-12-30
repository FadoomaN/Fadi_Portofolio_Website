-- Drafts, history, trash and address redirects for journey stories.
-- A story is a row in thread_subthreads, and its text is in the one thread_entries row that belongs to it.
begin;

alter table public.content_items
  drop constraint content_items_kind_check,
  add constraint content_items_kind_check check (kind in ('journey', 'project', 'devlog', 'news'));
alter table public.content_redirects
  drop constraint content_redirects_kind_check,
  add constraint content_redirects_kind_check check (kind in ('journey', 'project', 'devlog', 'news'));
comment on column public.content_redirects.scope is
  'The project of a dev log, the thread of a journey story, and zero otherwise.';

alter table public.thread_subthreads
  add column cover_alt text not null default '' check (char_length(cover_alt) <= 300);
alter table public.thread_entries add column document jsonb;

drop policy "Redirects to readable items" on public.content_redirects;
create policy "Redirects to readable items" on public.content_redirects for select to anon, authenticated
  using (
    exists (select 1 from public.threads t where t.id = item_id)
    or exists (select 1 from public.thread_subthreads s where s.id = item_id)
    or exists (select 1 from public.project_dev_logs l where l.id = item_id)
    or exists (select 1 from public.manual_news n where n.id = item_id)
  );

-- The feed on the home page must not name, or link to, something that left the site.
drop policy "Anyone can read Journey activity" on public.journey_activity;
create policy "Activity of readable content" on public.journey_activity for select to anon, authenticated
  using (
    exists (select 1 from public.threads t where t.id = thread_id)
    and (subthread_id is null or exists (select 1 from public.thread_subthreads s where s.id = subthread_id))
  );

-- The earlier editor saves the text column. The page must then show that, not an older document.
create function public.clear_entry_document() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.document := null;
  return new;
end;
$$;
create trigger thread_entries_clear_document before update on public.thread_entries
  for each row when (new.content is distinct from old.content and new.document is not distinct from old.document)
  execute function public.clear_entry_document();
revoke all on function public.clear_entry_document() from public;

-- Writes the live rows of a story. The entry keeps its ID, because comments and reactions belong to it.
create function public.publish_journey_story(p_id uuid, p_fields jsonb, p_document jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  parent uuid := (p_fields->>'thread_id')::uuid;
  story public.thread_subthreads;
begin
  if not exists (select 1 from public.threads where id = parent and destination = 'journey') then
    raise exception 'Journey thread not found' using errcode = '23503';
  end if;
  insert into public.thread_subthreads (id, thread_id, title, slug)
  values (p_id, parent, p_fields->>'title', p_fields->>'slug') on conflict (id) do nothing;
  select * into story from public.thread_subthreads where id = p_id for update;
  if story.thread_id <> parent then
    raise exception 'A story stays in its thread' using errcode = '23503';
  end if;
  story := jsonb_populate_record(story, p_fields - 'id');
  update public.thread_subthreads set
    title = story.title,
    slug = story.slug,
    description = story.description,
    cover_media_reference = story.cover_media_reference,
    cover_alt = story.cover_alt,
    cover_position_x = story.cover_position_x,
    cover_position_y = story.cover_position_y,
    sort_order = story.sort_order,
    status = 'published'
  where id = p_id;

  insert into public.thread_entries
    (thread_id, subthread_id, title, published_on, comments_enabled, status, content, created_by)
  values
    (parent, p_id, story.title, (p_fields->>'published_on')::date, (p_fields->>'comments_enabled')::boolean,
     'published', coalesce(p_fields->>'plain_text', ''), (select auth.uid()))
  on conflict (subthread_id) where subthread_id is not null do update set
    title = excluded.title,
    published_on = excluded.published_on,
    comments_enabled = excluded.comments_enabled,
    status = excluded.status,
    content = excluded.content;
  update public.thread_entries set document = p_document where subthread_id = p_id;
  delete from public.thread_media where entry_id in (select id from public.thread_entries where subthread_id = p_id);
end;
$$;

-- The same as before, with journey stories, and with the columns of the earlier editors kept in step:
-- they get the plain text of what is published now (plain_text in p_fields). The document is written
-- after them, because a change there clears it. p_replaced is a live version from an earlier editor,
-- which goes into the history first, so that nothing is lost.
drop function public.publish_content(text, uuid, integer, jsonb, jsonb, jsonb);
create function public.publish_content(
  p_kind text, p_id uuid, p_base_version integer, p_snapshot jsonb, p_fields jsonb, p_document jsonb,
  p_replaced jsonb default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  item public.content_items := public.lock_content_item(p_kind, p_id, p_base_version);
  fields jsonb := p_fields || '{"status": "published"}';
  plain_text text := coalesce(p_fields->>'plain_text', '');
  plain_blocks jsonb := case when plain_text = '' then '[]'
    else jsonb_build_array(jsonb_build_object('type', 'text', 'data', jsonb_build_object('text', plain_text))) end;
  item_scope uuid := '00000000-0000-0000-0000-000000000000';
  old_slug text;
  old_status text;
  new_slug text := p_fields->>'slug';
  post public.manual_news;
begin
  if item.trashed_at is not null then
    raise exception 'Recover the item before publishing it' using errcode = '22023';
  end if;

  if p_kind = 'project' then
    select slug, status into old_slug, old_status from public.threads where id = p_id;
    if not found then
      insert into public.threads (id, title, slug, destination, created_by)
      values (p_id, p_fields->>'title', new_slug, 'projects', (select auth.uid()));
    end if;
    perform public.save_project(p_id, fields, plain_blocks);
    update public.threads set document = p_document, cover_alt = coalesce(p_fields->>'cover_alt', '')
    where id = p_id;

  elsif p_kind = 'devlog' then
    item_scope := (p_fields->>'project_id')::uuid;
    select slug, status into old_slug, old_status from public.project_dev_logs where id = p_id;
    if not found then
      insert into public.project_dev_logs (id, project_id, title, slug)
      values (p_id, item_scope, p_fields->>'title', new_slug);
    end if;
    perform public.save_project_dev_log(
      p_id, item_scope, fields - 'project_id' || jsonb_build_object('content', left(plain_text, 30000)), '[]');
    update public.project_dev_logs set document = p_document where id = p_id;

  elsif p_kind = 'journey' then
    item_scope := (p_fields->>'thread_id')::uuid;
    select slug, status into old_slug, old_status from public.thread_subthreads where id = p_id;
    perform public.publish_journey_story(p_id, p_fields, p_document);

  else
    select * into post from public.manual_news where id = p_id for update;
    old_slug := post.slug;
    old_status := post.status;
    insert into public.manual_news (id, title, slug) values (p_id, p_fields->>'title', new_slug)
    on conflict (id) do nothing;
    select * into post from public.manual_news where id = p_id;
    post := jsonb_populate_record(post, fields - 'id');
    update public.manual_news set
      title = post.title,
      slug = post.slug,
      summary = post.summary,
      media_reference = post.media_reference,
      media_alt = post.media_alt,
      media_position_x = post.media_position_x,
      media_position_y = post.media_position_y,
      status = post.status,
      body = left(plain_text, 12000)
    where id = p_id;
    update public.manual_news set document = p_document where id = p_id;
  end if;

  delete from public.content_redirects where kind = p_kind and scope = item_scope and slug = new_slug;
  if old_slug <> new_slug and old_status <> 'draft' then
    insert into public.content_redirects (kind, scope, slug, item_id)
    values (p_kind, item_scope, old_slug, p_id)
    on conflict (kind, scope, slug) do update set item_id = excluded.item_id, created_at = now();
  else
    old_slug := null;
  end if;

  if p_replaced is not null then
    perform public.add_content_revision(p_id, 'published', p_replaced);
  end if;
  perform public.add_content_revision(p_id, 'published', p_snapshot);
  update public.content_items set draft = null, version = version + 1, published_at = now()
  where id = p_id returning * into item;
  return jsonb_build_object(
    'version', item.version, 'liveAt', item.published_at, 'slug', new_slug, 'redirectedFrom', old_slug
  );
end;
$$;

-- Takes an item off the public site. Returns whether it has a live row.
create or replace function public.archive_live_content(p_kind text, p_id uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_kind = 'project' then
    update public.threads set status = 'archived' where id = p_id and destination = 'projects';
  elsif p_kind = 'devlog' then
    update public.project_dev_logs set status = 'archived' where id = p_id;
  elsif p_kind = 'journey' then
    update public.thread_subthreads set status = 'archived' where id = p_id;
  else
    update public.manual_news set status = 'archived' where id = p_id;
  end if;
  return found;
end;
$$;

revoke all on function
  public.publish_journey_story(uuid, jsonb, jsonb),
  public.publish_content(text, uuid, integer, jsonb, jsonb, jsonb, jsonb)
from public;
grant execute on function
  public.publish_journey_story(uuid, jsonb, jsonb),
  public.publish_content(text, uuid, integer, jsonb, jsonb, jsonb, jsonb)
to authenticated;

notify pgrst, 'reload schema';
commit;
