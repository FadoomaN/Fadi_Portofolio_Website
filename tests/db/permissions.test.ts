import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { connect } from './support';

let db: pg.Client;

beforeAll(async () => {
  db = await connect();
  await db.query('begin');
});

afterAll(async () => {
  await db?.query('rollback');
  await db?.end();
});

async function callableBy(role: string) {
  const { rows } = await db.query<{ name: string }>(
    `select proname as name from pg_proc
     where pronamespace = 'public'::regnamespace and has_function_privilege($1, oid, 'execute')
     order by proname collate "C"`,
    [role],
  );
  return rows.map((row) => row.name);
}

async function tablesWith(role: string, privileges: string[]) {
  const { rows } = await db.query<{ item: string }>(
    `select c.relname || ' ' || p as item from pg_class c, unnest($2::text[]) p
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
       and has_table_privilege($1, c.oid, p)`,
    [role, privileges],
  );
  return rows.map((row) => row.item);
}

it('lets visitors call only the public functions', async () => {
  expect(await callableBy('anon')).toEqual([
    'first_image',
    'first_published_at',
    'get_entry_feedback',
    'get_public_contact',
    'page_feedback',
    'placed_polls',
    'project_entries',
    'project_entry_neighbours',
    'project_progress',
    'public_updates',
    'read_poll',
    'shows_block',
  ]);
});

it('lets a signed-in session call only the public and owner functions', async () => {
  expect(await callableBy('authenticated')).toEqual([
    'add_content_revision',
    'admin_entry_stats',
    'archive_live_content',
    'article_usage',
    'delete_content',
    'discard_content_draft',
    'feedback_by_page',
    'first_image',
    'first_published_at',
    'get_entry_feedback',
    'get_public_contact',
    'is_admin',
    'last_schedule_run',
    'lock_content_item',
    'media_usage',
    'page_feedback',
    'page_view_summary',
    'placed_polls',
    'poll_counts',
    'project_entries',
    'project_entry_neighbours',
    'project_progress',
    'public_updates',
    'publish_content',
    'publish_content_update',
    'publish_journey_story',
    'publish_scheduled_item',
    'put_content_live',
    'read_poll',
    'recover_content',
    'remove_content',
    'rename_category',
    'save_about',
    'save_about_version',
    'save_admin_profile',
    'save_content_draft',
    'save_journey_subthread',
    'save_project',
    'save_project_dev_log',
    'save_thread_entry',
    'schedule_content',
    'send_newsletter',
    'set_content_aside',
    'shared_block_usage',
    'shows_block',
    'site_today',
    'sort_categories',
    'sort_experiences',
    'trash_content',
    'unpublish_content',
  ]);
});

it('lets the server record feedback and contact attempts', async () => {
  expect(await callableBy('service_role')).toEqual(
    expect.arrayContaining([
      'count_page_view',
      'publish_checked_comment',
      'reserve_comment_check',
      'reserve_contact_submission',
      'save_comment',
      'save_poll_answer',
      'save_reaction',
      'submit_entry_feedback',
    ]),
  );
});

it('gives browsers no table permissions beyond reading and the owner’s edits', async () => {
  expect(await tablesWith('anon', ['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'])).toEqual([]);
  expect(await tablesWith('authenticated', ['TRUNCATE', 'REFERENCES', 'TRIGGER'])).toEqual([]);
});

it('keeps a new table closed until its migration grants access', async () => {
  await db.query('create table public.new_table (id uuid primary key)');
  expect((await tablesWith('anon', ['SELECT', 'INSERT'])).filter((item) => item.startsWith('new_table'))).toEqual([]);
  expect(
    (await tablesWith('authenticated', ['SELECT', 'INSERT'])).filter((item) => item.startsWith('new_table')),
  ).toEqual([]);
});

it('keeps a new function closed until its migration grants access', async () => {
  await db.query('create function public.new_function() returns integer language sql as $$ select 1 $$');
  for (const role of ['anon', 'authenticated']) expect(await callableBy(role)).not.toContain('new_function');
  expect(await callableBy('service_role')).toContain('new_function');
});

it('limits media uploads to images of 8 MB', async () => {
  const { rows } = await db.query(
    "select public, file_size_limit::int as size, allowed_mime_types as types from storage.buckets where id = 'media'",
  );
  expect(rows).toEqual([
    { public: true, size: 8 * 1024 * 1024, types: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] },
  ]);
});
