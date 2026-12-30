-- Content as the version on the live site stores it, in the shapes that its editors write. All of it is invented.
insert into auth.users (id, email) values ('99999999-9999-4999-8999-999999999999', 'owner@example.test');
insert into public.admin_users (user_id) values ('99999999-9999-4999-8999-999999999999');
insert into public.admin_contact_settings (user_id, operations_email) values
  ('99999999-9999-4999-8999-999999999999', 'owner@example.test');
insert into public.public_contact_settings (id, email, github_url, show_email) values
  (1, 'hello@example.test', 'https://example.test/me', false)
on conflict (id) do update set email = excluded.email, github_url = excluded.github_url, show_email = false;
update public.site_profile set portrait_media_reference = '/portrait.jpg', portrait_object_position = 'top';

insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;
insert into storage.objects (bucket_id, name, metadata) values
  ('media', 'admin/with-details.png', '{"mimetype": "image/png", "size": 2048}'),
  ('media', 'admin/without-details', null);

insert into public.threads (id, title, slug, destination, status, category, tags, description, cover_media_reference, cover_position_x, cover_position_y, project_version, project_started_on, project_progress) values
  ('20000000-0000-4000-8000-0000000000a1', 'Judo', 'judo', 'journey', 'published', 'Sport', '{}', 'Åtta år på mattan', '/judo.jpg', 0, 100, null, null, null),
  ('20000000-0000-4000-8000-0000000000a2', 'Not ready', 'not-ready', 'journey', 'draft', '', '{}', '', null, 50, 50, null, null, null),
  ('20000000-0000-4000-8000-0000000000a3', 'Robot', 'robot', 'projects', 'published', 'Embedded', '{C++,STM32}', 'Follows a line', '/robot.jpg', 25, 75, '1.4', '2025-02-03', 60),
  ('20000000-0000-4000-8000-0000000000a4', 'Bare', 'bare', 'projects', 'published', '', '{}', '', null, 50, 50, null, null, null),
  ('20000000-0000-4000-8000-0000000000a5', 'Put away', 'put-away', 'projects', 'archived', '', '{}', '', null, 50, 50, null, null, null),
  ('20000000-0000-4000-8000-0000000000a6', 'Past', 'past', 'journey', 'archived', '', '{}', '', null, 50, 50, null, null, null),
  ('20000000-0000-4000-8000-0000000000a7', 'Idea', 'idea', 'projects', 'draft', '', '{}', '', null, 50, 50, null, null, null);

insert into public.thread_subthreads (id, thread_id, title, slug, status, description, cover_media_reference) values
  ('20000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-0000000000a1', 'First belt', 'first-belt', 'published', 'Yellow', '/belt.jpg'),
  ('20000000-0000-4000-8000-0000000000b2', '20000000-0000-4000-8000-0000000000a1', 'Without text', 'without-text', 'published', '', null),
  ('20000000-0000-4000-8000-0000000000b3', '20000000-0000-4000-8000-0000000000a1', 'Unfinished', 'unfinished', 'draft', '', null),
  -- Published, but visitors must not see them, because their thread is not public.
  ('20000000-0000-4000-8000-0000000000b4', '20000000-0000-4000-8000-0000000000a2', 'In a draft', 'in-a-draft', 'published', '', null),
  ('20000000-0000-4000-8000-0000000000b5', '20000000-0000-4000-8000-0000000000a6', 'In the archive', 'in-the-archive', 'published', '', null);
insert into public.thread_entries (id, thread_id, subthread_id, title, published_on, content, status, comments_enabled) values
  ('20000000-0000-4000-8000-0000000000c1', '20000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-0000000000b1', 'First belt', '2025-05-06',
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Formatted text"}]}]}', 'published', false),
  ('20000000-0000-4000-8000-0000000000c3', '20000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-0000000000b3', 'Unfinished', '2025-06-07', 'Plain text' || chr(10) || chr(10) || 'in two parts', 'draft', true),
  ('20000000-0000-4000-8000-0000000000c4', '20000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-0000000000b4', 'In a draft', '2025-06-08', 'Hidden', 'published', true),
  ('20000000-0000-4000-8000-0000000000c5', '20000000-0000-4000-8000-0000000000a6', '20000000-0000-4000-8000-0000000000b5', 'In the archive', '2025-06-09', 'Hidden', 'published', true);
insert into public.thread_media (entry_id, media_type, media_reference, media_alt, caption, sort_order) values
  ('20000000-0000-4000-8000-0000000000c1', 'image', '/one.jpg', 'One', 'First', 0),
  ('20000000-0000-4000-8000-0000000000c1', 'external-video', 'https://example.test/video', '', '', 1),
  ('20000000-0000-4000-8000-0000000000c4', 'image', '/hidden.jpg', '', '', 0),
  ('20000000-0000-4000-8000-0000000000c5', 'image', '/hidden.jpg', '', '', 0);
insert into public.entry_comments (id, entry_id, visitor_hash, request_id, author_name, body, status, parent_comment_id) values
  ('20000000-0000-4000-8000-0000000000d1', '20000000-0000-4000-8000-0000000000c1', 'a', gen_random_uuid(), 'Reader', 'Well done', 'published', null),
  ('20000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-0000000000c1', 'b', gen_random_uuid(), 'Writer', 'I agree', 'published', '20000000-0000-4000-8000-0000000000d1'),
  ('20000000-0000-4000-8000-0000000000d3', '20000000-0000-4000-8000-0000000000c1', 'c', gen_random_uuid(), 'Spam', 'Buy this', 'rejected', null),
  ('20000000-0000-4000-8000-0000000000d4', '20000000-0000-4000-8000-0000000000c1', 'd', gen_random_uuid(), 'Waiting', 'Please check this', 'pending', null);
insert into public.entry_reactions (entry_id, visitor_hash, value) values
  ('20000000-0000-4000-8000-0000000000c1', 'a', 1), ('20000000-0000-4000-8000-0000000000c1', 'b', -1);

insert into public.project_blocks (project_id, type, sort_order, data) values
  ('20000000-0000-4000-8000-0000000000a3', 'text', 0, '{"text": "How it works"}'),
  ('20000000-0000-4000-8000-0000000000a3', 'code', 1, '{"code": "int main() {}", "language": "cpp"}');
insert into public.project_dev_logs (id, project_id, title, slug, status, entry_date, version, tag, content) values
  ('20000000-0000-4000-8000-0000000000e1', '20000000-0000-4000-8000-0000000000a3', 'Sensors', 'sensors', 'published', '2025-03-04', '1.1', 'Hardware', 'They work'),
  ('20000000-0000-4000-8000-0000000000e2', '20000000-0000-4000-8000-0000000000a3', 'Motors', 'motors', 'draft', '2025-04-05', null, null, ''),
  ('20000000-0000-4000-8000-0000000000e3', '20000000-0000-4000-8000-0000000000a7', 'In a draft', 'in-a-draft', 'published', '2025-05-05', null, null, 'Hidden'),
  ('20000000-0000-4000-8000-0000000000e4', '20000000-0000-4000-8000-0000000000a5', 'In the archive', 'in-the-archive', 'published', '2025-05-06', null, null, 'Hidden');
insert into public.project_devlog_blocks (devlog_id, type, sort_order, data) values
  ('20000000-0000-4000-8000-0000000000e1', 'image', 0, '{"mediaReference": "/sensor.jpg", "alt": "A sensor"}'),
  ('20000000-0000-4000-8000-0000000000e3', 'text', 0, '{"text": "Hidden"}'),
  ('20000000-0000-4000-8000-0000000000e4', 'text', 0, '{"text": "Hidden"}');

insert into public.manual_news (slug, title, body, media_reference, published_at) values
  ('hello', 'Hello', 'A first post', '/hello.jpg', '2025-07-08 09:10+02'),
  ('short', 'Short', '', null, '2025-08-09 10:11+02');
insert into public.contact_messages (name, email, subject, message, status) values
  ('Reader', 'reader@example.test', 'Hello', 'A message long enough to store.', 'read');
insert into public.projects (title, slug, status) values ('From the first version', 'first-version', 'published');
insert into public.journey_threads (id, title, slug, status) values
  ('20000000-0000-4000-8000-0000000000f1', 'From the first version', 'first-version', 'published');
insert into public.journey_updates (thread_id, title, published_on, status) values
  ('20000000-0000-4000-8000-0000000000f1', 'Update', '2025-01-01', 'published');
