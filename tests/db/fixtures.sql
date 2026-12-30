-- One published and one draft record of everything, plus one row in every private table.
insert into public.admin_contact_settings (user_id, operations_email) values
  ('99999999-9999-4999-8999-999999999999', 'owner@example.test');
insert into public.about_content (id, intro) values (1, 'Intro') on conflict (id) do nothing;
insert into public.public_contact_settings (id, github_url) values (1, 'https://example.test') on conflict (id) do nothing;

insert into public.threads (id, title, slug, destination, status) values
  ('10000000-0000-4000-8000-0000000000a1', 'Journey', 'test-journey', 'journey', 'published'),
  ('10000000-0000-4000-8000-0000000000a2', 'Journey draft', 'test-journey-draft', 'journey', 'draft'),
  ('10000000-0000-4000-8000-0000000000a3', 'Project', 'test-project', 'projects', 'published'),
  ('10000000-0000-4000-8000-0000000000a4', 'Project draft', 'test-project-draft', 'projects', 'draft');
insert into public.thread_subthreads (id, thread_id, title, slug, status) values
  ('10000000-0000-4000-8000-0000000000b1', '10000000-0000-4000-8000-0000000000a1', 'Story', 'story', 'published'),
  ('10000000-0000-4000-8000-0000000000b2', '10000000-0000-4000-8000-0000000000a1', 'Story draft', 'story-draft', 'draft'),
  ('10000000-0000-4000-8000-0000000000b3', '10000000-0000-4000-8000-0000000000a2', 'Story in a draft', 'story-in-draft', 'published');
insert into public.thread_entries (id, thread_id, subthread_id, title, published_on, status) values
  ('10000000-0000-4000-8000-0000000000c1', '10000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-0000000000b1', 'Story', '2026-01-01', 'published'),
  ('10000000-0000-4000-8000-0000000000c2', '10000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-0000000000b2', 'Story draft', '2026-01-01', 'published'),
  ('10000000-0000-4000-8000-0000000000c3', '10000000-0000-4000-8000-0000000000a2', '10000000-0000-4000-8000-0000000000b3', 'Story in a draft', '2026-01-01', 'published');
insert into public.thread_media (entry_id, media_type, media_reference) values
  ('10000000-0000-4000-8000-0000000000c1', 'image', '/public.jpg'),
  ('10000000-0000-4000-8000-0000000000c2', 'image', '/draft.jpg'),
  ('10000000-0000-4000-8000-0000000000c3', 'image', '/draft.jpg');
insert into public.entry_comments (entry_id, visitor_hash, request_id, author_name, body, status) values
  ('10000000-0000-4000-8000-0000000000c1', 'hash', gen_random_uuid(), 'Reader', 'Published', 'published'),
  ('10000000-0000-4000-8000-0000000000c1', 'hash', gen_random_uuid(), 'Reader', 'Pending', 'pending'),
  ('10000000-0000-4000-8000-0000000000c1', 'hash', gen_random_uuid(), 'Reader', 'Rejected', 'rejected');
insert into public.entry_comments (thread_id, visitor_hash, request_id, author_name, body, status) values
  ('10000000-0000-4000-8000-0000000000a3', 'hash', gen_random_uuid(), 'Reader', 'On a project', 'published');
insert into public.entry_reactions (entry_id, visitor_hash, value) values
  ('10000000-0000-4000-8000-0000000000c1', 'hash', 1);
insert into public.polls (id, kind, question, choices, status) values
  ('10000000-0000-4000-8000-0000000000f7', 'choice', 'Tea or coffee?', '[{"id": "10000000-0000-4000-8000-0000000000f8", "label": "Tea"}, {"id": "10000000-0000-4000-8000-0000000000f9", "label": "Coffee"}]', 'published');
insert into public.poll_answers (poll_id, visitor_hash, choice, status) values
  ('10000000-0000-4000-8000-0000000000f7', 'hash', '10000000-0000-4000-8000-0000000000f8', 'published');
insert into public.checked_visitors (visitor_hash) values ('hash');
insert into public.feedback_rate_limits (visitor_hash, action, window_start) values ('hash', 'reaction', now());

insert into public.project_blocks (project_id, type) values
  ('10000000-0000-4000-8000-0000000000a3', 'text'),
  ('10000000-0000-4000-8000-0000000000a4', 'text');
insert into public.project_dev_logs (id, project_id, title, slug, status) values
  ('10000000-0000-4000-8000-0000000000d1', '10000000-0000-4000-8000-0000000000a3', 'Log', 'log', 'published'),
  ('10000000-0000-4000-8000-0000000000d2', '10000000-0000-4000-8000-0000000000a3', 'Log draft', 'log-draft', 'draft'),
  ('10000000-0000-4000-8000-0000000000d3', '10000000-0000-4000-8000-0000000000a4', 'Log in a draft', 'log-in-draft', 'published');
insert into public.project_devlog_blocks (devlog_id, type, sort_order) values
  ('10000000-0000-4000-8000-0000000000d1', 'text', 0),
  ('10000000-0000-4000-8000-0000000000d2', 'text', 0),
  ('10000000-0000-4000-8000-0000000000d3', 'text', 0);

insert into public.experiences (organization, role, start_date, status) values
  ('Test Lab', 'Engineer', '2026-01-01', 'published'),
  ('Test Lab', 'Engineer', '2026-01-01', 'draft');
insert into public.manual_news (slug, title, status) values
  ('test-news', 'News', 'published'),
  ('test-news-archived', 'Archived news', 'archived');

insert into public.content_items (id, kind, draft) values
  ('10000000-0000-4000-8000-0000000000a3', 'project', '{"title": "Unpublished change"}'),
  ('10000000-0000-4000-8000-0000000000a4', 'project', null);
insert into public.content_revisions (item_id, state, snapshot) values
  ('10000000-0000-4000-8000-0000000000a3', 'published', '{"title": "Project"}');
insert into public.content_redirects (kind, slug, item_id) values
  ('project', 'old-project', '10000000-0000-4000-8000-0000000000a3'),
  ('project', 'old-draft', '10000000-0000-4000-8000-0000000000a4');
insert into public.contact_messages (name, email, subject, message) values
  ('Reader', 'reader@example.test', 'Hello', 'A message long enough to store.');
insert into public.contact_submission_limits (visitor_id) values (gen_random_uuid());

-- Legacy tables that remain until the cleanup phase.
insert into public.journey_threads (id, title, slug, status) values
  ('10000000-0000-4000-8000-0000000000e1', 'Legacy', 'test-legacy', 'published'),
  ('10000000-0000-4000-8000-0000000000e2', 'Legacy draft', 'test-legacy-draft', 'draft');
insert into public.journey_updates (thread_id, title, published_on, status) values
  ('10000000-0000-4000-8000-0000000000e1', 'Update', '2026-01-01', 'published'),
  ('10000000-0000-4000-8000-0000000000e2', 'Update in a draft', '2026-01-01', 'published');
insert into public.projects (id, title, slug, status) values
  ('10000000-0000-4000-8000-0000000000f1', 'Legacy', 'test-legacy', 'published'),
  ('10000000-0000-4000-8000-0000000000f2', 'Legacy draft', 'test-legacy-draft', 'draft');
insert into public.project_updates (project_id, title, published_on, status) values
  ('10000000-0000-4000-8000-0000000000f1', 'Update', '2026-01-01', 'published'),
  ('10000000-0000-4000-8000-0000000000f2', 'Update in a draft', '2026-01-01', 'published');
insert into public.request_limits (action, client, window_ends_at) values ('sign_in', repeat('a', 64), now());

insert into public.media_assets (path, type, bytes) values ('admin/fixture.png', 'image/png', 1);
insert into public.content_events (kind, item_id, event) values
  ('project', '10000000-0000-4000-8000-0000000000a3', 'published'),
  ('project', '10000000-0000-4000-8000-0000000000a4', 'published');
insert into public.thread_redirects (slug, thread_id) values
  ('old-journey', '10000000-0000-4000-8000-0000000000a1'),
  ('old-journey-draft', '10000000-0000-4000-8000-0000000000a2');
insert into public.admin_notes (id, text) values (gen_random_uuid(), 'Remember this');
insert into public.content_schedule (item_id, publish_at, base_version, snapshot, fields, document, scheduled_by) values
  ('10000000-0000-4000-8000-0000000000a4', '2099-01-01', 0, '{}', '{}', '{}', '99999999-9999-4999-8999-999999999999');
insert into public.content_templates (id, kind, name, snapshot) values (gen_random_uuid(), 'news', 'Weekly news', '{}');
insert into public.page_views (day, path, title) values ('2026-01-01', '/', 'Home');

insert into public.shared_blocks (id, name, document) values
  ('10000000-0000-4000-8000-0000000000ab', 'On a public page', '{"type": "doc", "content": []}'),
  ('10000000-0000-4000-8000-0000000000ac', 'Only in a draft', '{"type": "doc", "content": []}');
update public.manual_news set document =
  '{"type": "doc", "content": [{"type": "sharedBlock", "attrs": {"id": "10000000-0000-4000-8000-0000000000ab"}}]}'
  where slug = 'test-news';
insert into public.admin_sign_ins (session_id, has_code) values (gen_random_uuid(), true);
insert into public.newsletter_subscribers (id, email) values ('10000000-0000-4000-8000-0000000000ba', 'reader@example.test');
insert into public.newsletters (id, subject, body) values ('10000000-0000-4000-8000-0000000000bb', 'Hello', 'Hello');
insert into public.newsletter_deliveries (newsletter_id, subscriber_id)
  values ('10000000-0000-4000-8000-0000000000bb', '10000000-0000-4000-8000-0000000000ba');
