-- Gives each database role only what the application uses. Row-level security stays the main
-- control; these permissions are a second barrier behind it.
begin;

-- Visitors read published content and never write to a table.
revoke all on all tables in schema public from anon;
grant select on
  public.about_content, public.about_sections, public.experiences, public.journey_activity,
  public.journey_categories, public.journey_threads, public.journey_updates, public.manual_news,
  public.project_blocks, public.project_dev_logs, public.project_devlog_blocks,
  public.project_updates, public.projects, public.site_footer_settings, public.site_profile,
  public.thread_entries, public.thread_media, public.thread_subthreads, public.threads
to anon;
grant select (id, entry_id, parent_comment_id, author_name, body, status, created_at, updated_at)
  on public.entry_comments to anon;

-- The owner edits rows, not table structure. Activity is written by triggers only.
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke insert, update, delete on public.journey_activity from authenticated;

-- Trigger functions are never called directly.
revoke all on function
  public.set_updated_at(), public.require_journey_subthread(),
  public.log_journey_thread_update(), public.log_journey_subthread_activity()
from public, anon, authenticated;

revoke all on function public.save_admin_profile(text, text, text, text, text, text, text)
  from public, anon;

-- The website's server checks these requests before they reach the database.
revoke all on function public.reserve_contact_submission(uuid) from public, anon, authenticated;
revoke all on function public.submit_entry_feedback(uuid, uuid, text, integer, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.submit_entry_feedback(uuid, uuid, text, integer, text, text, uuid)
  to service_role;

-- New tables and functions start closed to browsers. Their migration grants what they need.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
-- PostgreSQL itself lets everyone run a new function. That default can only be changed for all schemas.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- The same limits as the upload route. Files stay readable by address, because the bucket is
-- public; only the owner can list them.
update storage.buckets
set file_size_limit = 8 * 1024 * 1024,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'media';
drop policy "Public media is readable" on storage.objects;
create policy "Admins list media" on storage.objects for select to authenticated
using (bucket_id = 'media' and (select public.is_admin()));

notify pgrst, 'reload schema';
commit;
