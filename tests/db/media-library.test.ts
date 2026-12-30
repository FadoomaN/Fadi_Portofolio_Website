import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { ADMIN, VISITOR, actAs, actAsOwner, connect, createAdmin, errorCode } from './support';

const address = (name: string) => `https://ref.supabase.co/storage/v1/object/public/media/admin/${name}.jpg`;
const THREAD = '30000000-0000-4000-8000-000000000001';
const STORY = '30000000-0000-4000-8000-000000000002';
const NEWS = '30000000-0000-4000-8000-000000000003';

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await createAdmin(db);
  await actAs(db, ADMIN);
});
afterEach(() => db.query('rollback'));

const usage = async (name: string) =>
  (
    await db.query('select state, kind, title from public.media_usage() where path = $1 order by state desc, kind', [
      `admin/${name}.jpg`,
    ])
  ).rows;

const addFile = (path: string) =>
  db.query("insert into public.media_assets (path, type, bytes) values ($1, 'image/jpeg', 1)", [path]);

test('finds images in every kind of content', async () => {
  for (const name of ['thread', 'cover', 'document', 'body', 'about', 'draft', 'old', 'unused'])
    await addFile(`admin/${name}.jpg`);
  const image = (name: string) => ({ type: 'doc', content: [{ type: 'image', attrs: { src: address(name) } }] });
  const richText = JSON.stringify({ type: 'doc', content: [{ type: 'image', attrs: { src: address('body') } }] });
  await db.query(
    "insert into public.threads (id, title, slug, destination, cover_media_reference, status) values ($1, 'Karate', 'karate', 'journey', $2, 'published')",
    [THREAD, address('thread')],
  );
  await db.query(
    "insert into public.thread_subthreads (id, thread_id, title, slug, cover_media_reference) values ($1, $2, 'Belt', 'belt', $3)",
    [STORY, THREAD, address('cover')],
  );
  await db.query(
    "insert into public.thread_entries (thread_id, subthread_id, title, published_on, document) values ($1, $2, 'Belt', '2026-01-01', $3)",
    [THREAD, STORY, image('document')],
  );
  await db.query("insert into public.manual_news (id, title, slug, body) values ($1, 'Hello', 'hello', $2)", [
    NEWS,
    richText,
  ]);
  await db.query('update public.about_content set media_reference = $1', [address('about')]);
  await db.query('select public.save_content_draft($1, $2, 0, $3)', [
    'news',
    NEWS,
    { title: 'Draft', cover: { src: address('draft') } },
  ]);
  await db.query('select public.set_content_aside($1, $2, $3)', [
    'news',
    NEWS,
    { title: 'Old', cover: { src: address('old') } },
  ]);

  expect(await usage('thread')).toEqual([{ state: 'live', kind: 'thread', title: 'Karate' }]);
  for (const name of ['cover', 'document'])
    expect(await usage(name)).toEqual([{ state: 'live', kind: 'journey', title: 'Belt' }]);
  expect(await usage('body')).toEqual([{ state: 'live', kind: 'news', title: 'Hello' }]);
  expect(await usage('about')).toEqual([{ state: 'live', kind: 'about', title: 'About' }]);
  expect(await usage('draft')).toEqual([{ state: 'draft', kind: 'news', title: 'Draft' }]);
  expect(await usage('old')).toEqual([{ state: 'history', kind: 'news', title: 'Old' }]);
  expect(await usage('unused')).toEqual([]);
});

test.each([
  ['a full stop', 'admin/dot.jpg', `See ${address('dot')}. End`],
  ['an encoded space', 'admin/my photo.jpg', address('my%20photo')],
  ['no address around it', 'admin/bare.jpg', 'admin/bare.jpg'],
])('finds a file with %s', async (_, path, text) => {
  await addFile(path);
  await db.query("insert into public.manual_news (title, slug, body) values ('Hello', 'hello', $1)", [text]);
  expect((await db.query('select path from public.media_usage()')).rows).toEqual([{ path }]);
});

// Tables that never show a file of the owner. What is scheduled is also in the draft or the live row. A new table must be added here or to media_usage().
// The kind of an item, the state of a version and the name of settings hold one of a few fixed words.
const WITHOUT_FILES = [
  'admin_activity',
  'admin_contact_settings',
  'admin_notes',
  'admin_sign_ins',
  'admin_users',
  'comment_rules',
  'checked_visitors',
  'contact_messages',
  'contact_submission_limits',
  'content_events',
  'content_redirects',
  'content_schedule',
  'entry_comments',
  'entry_reactions',
  'feedback_rate_limits',
  'journey_activity',
  'media_assets',
  'newsletter_deliveries',
  'newsletter_settings',
  'newsletter_subscribers',
  'newsletters',
  'owner_notifications',
  'page_views',
  'poll_answers',
  'polls',
  'request_limits',
  'thread_redirects',
];

test('searches every text column of the content', async () => {
  await actAsOwner(db);
  await db.query(await readFile(new URL('./fixtures.sql', import.meta.url), 'utf8'));
  await db.query(
    "insert into public.journey_categories (name, slug) values ('Category', 'test-category') on conflict do nothing",
  );
  const { rows: columns } = await db.query(
    `
    select c.table_name as table, c.column_name as column, c.data_type as type
    from information_schema.columns c join information_schema.tables t using (table_schema, table_name)
    where c.table_schema = 'public' and t.table_type = 'BASE TABLE' and c.data_type in ('text', 'character varying', 'jsonb', 'json', 'ARRAY')
      and c.table_name <> all ($1) and (c.table_name, c.column_name) not in (('content_items', 'kind'), ('content_revisions', 'state'), ('site_settings', 'name'))`,
    [WITHOUT_FILES],
  );
  expect(columns.length).toBeGreaterThan(80);
  // The rules of each column do not matter here, only whether it is searched.
  const { rows: rules } = await db.query(`
    select conrelid::regclass::text as table, quote_ident(conname) as name from pg_constraint
    where connamespace = 'public'::regnamespace and contype = 'c'`);
  for (const rule of rules) await db.query(`alter table ${rule.table} drop constraint ${rule.name}`);
  await db.query('set local session_replication_role = replica');

  // Every column names a file of its own.
  for (const { table, column, type } of columns) {
    const file = `${table}.${column}`;
    await addFile(`admin/${file}.jpg`);
    const value =
      type === 'jsonb' ? "jsonb_build_object('src', $1::text)" : type === 'ARRAY' ? 'array[$1::text]' : '$1';
    const { rowCount } = await db.query(
      `update public.${table} set ${column} = ${value} where ctid = (select min(ctid) from public.${table})`,
      [address(file)],
    );
    expect(rowCount, file).toBeGreaterThan(0);
  }
  await actAs(db, ADMIN);
  const { rows } = await db.query('select distinct path from public.media_usage()');
  const found = rows.map(({ path }) => path);
  const missed = columns
    .map(({ table, column }) => `admin/${table}.${column}.jpg`)
    .filter((path) => !found.includes(path));
  expect(missed).toEqual([]);
});

test('the home page feed drops an image that was deleted', async () => {
  await db.query(
    "insert into public.threads (id, title, slug, destination, status) values ($1, 'Karate', 'karate', 'journey', 'published')",
    [THREAD],
  );
  await db.query(
    "insert into public.thread_subthreads (id, thread_id, title, slug, cover_media_reference, status) values ($1, $2, 'Belt', 'belt', $3, 'published')",
    [STORY, THREAD, address('cover')],
  );
  await db.query(
    "insert into public.media_assets (path, type, bytes) values ('admin/cover.jpg', 'image/jpeg', 1), ('admin/other.jpg', 'image/jpeg', 1)",
  );
  const shown = async () =>
    (await db.query('select media_reference from public.journey_activity where subthread_id = $1', [STORY])).rows[0]
      .media_reference;
  await db.query("delete from public.media_assets where path = 'admin/other.jpg'");
  expect(await shown()).toBe(address('cover'));
  await db.query("delete from public.media_assets where path = 'admin/cover.jpg'");
  expect(await shown()).toBeNull();
});

test('visitors cannot ask where images are used', async () => {
  await actAs(db, VISITOR);
  expect(await errorCode(db, 'select * from public.media_usage()', [])).toBe('42501');
  await actAsOwner(db);
});
