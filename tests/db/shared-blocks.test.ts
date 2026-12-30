import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { ADMIN, VISITOR, actAs, actAsOwner, connect, createAdmin } from './support';

const id = (last: string) => `40000000-0000-4000-8000-0000000000${last}`;
const BLOCK = id('01');
const PROJECT = id('02');
const LOG = id('03');
const THREAD = id('04');
const STORY = id('05');
const NEWS = id('06');
const TEMPLATE = id('07');

const usingBlock = { type: 'doc', content: [{ type: 'paragraph' }, { type: 'sharedBlock', attrs: { id: BLOCK } }] };
const withoutBlock = { type: 'doc', content: [{ type: 'paragraph' }] };

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await createAdmin(db);
  await db.query("insert into public.shared_blocks (id, name, document) values ($1, 'About the robot', $2)", [
    BLOCK,
    withoutBlock,
  ]);
  await db.query(
    `insert into public.threads (id, title, slug, destination, status) values
     ($1, 'Robot', 'robot', 'projects', 'published'), ($2, 'Karate', 'karate', 'journey', 'published')`,
    [PROJECT, THREAD],
  );
  await db.query(
    "insert into public.project_dev_logs (id, project_id, title, slug, status) values ($1, $2, 'Motor', 'motor', 'published')",
    [LOG, PROJECT],
  );
  await db.query(
    "insert into public.thread_subthreads (id, thread_id, title, slug, status) values ($1, $2, 'Belt', 'belt', 'published')",
    [STORY, THREAD],
  );
  await db.query(
    "insert into public.thread_entries (thread_id, subthread_id, title, published_on, status) values ($1, $2, 'Belt', '2026-01-01', 'published')",
    [THREAD, STORY],
  );
  await db.query(
    "insert into public.manual_news (id, title, slug, status) values ($1, 'Hello', 'hello', 'published')",
    [NEWS],
  );
});
afterEach(() => db.query('rollback'));

const write = (table: string, key: string, item: string, document: object) =>
  db.query(`update public.${table} set document = $1 where ${key} = $2`, [document, item]);

async function visitorSeesBlock() {
  await actAs(db, VISITOR);
  const { rowCount } = await db.query('select id from public.shared_blocks');
  await actAsOwner(db);
  return rowCount === 1;
}

async function usage() {
  await actAs(db, ADMIN);
  const { rows } = await db.query('select kind, item_id, title, state from public.shared_block_usage() order by kind');
  await actAsOwner(db);
  return rows;
}

const PLACES = [
  { kind: 'project', table: 'threads', key: 'id', item: PROJECT, title: 'Robot', parent: null },
  { kind: 'devlog', table: 'project_dev_logs', key: 'id', item: LOG, title: 'Motor', parent: PROJECT },
  { kind: 'journey', table: 'thread_entries', key: 'subthread_id', item: STORY, title: 'Belt', parent: THREAD },
  { kind: 'news', table: 'manual_news', key: 'id', item: NEWS, title: 'Hello', parent: null },
];

test.each(PLACES)('a visitor reads a block while a public $kind uses it', async (place) => {
  const { kind, table, key, item, title, parent } = place;
  expect(await visitorSeesBlock()).toBe(false);
  expect(await usage()).toEqual([]);

  await write(table, key, item, usingBlock);
  expect(await visitorSeesBlock()).toBe(true);
  expect(await usage()).toEqual([{ kind, item_id: item, title, state: 'public' }]);

  if (parent) await db.query("update public.threads set status = 'archived' where id = $1", [parent]);
  else await db.query(`update public.${table} set status = 'archived' where ${key} = $1`, [item]);
  expect(await visitorSeesBlock()).toBe(false);
  expect(await usage()).toEqual([{ kind, item_id: item, title, state: 'draft' }]);
});

test('a block in a draft, in the trash or in a template stays private and counts as used', async () => {
  await db.query("insert into public.content_items (id, kind, draft) values ($1, 'news', $2)", [
    NEWS,
    { title: 'Hello again', body: usingBlock },
  ]);
  await db.query("insert into public.content_templates (id, kind, name, snapshot) values ($1, 'news', 'Weekly', $2)", [
    TEMPLATE,
    { body: usingBlock },
  ]);
  const template = { kind: 'template', item_id: TEMPLATE, title: 'Weekly', state: 'draft' };
  const news = { kind: 'news', item_id: NEWS, title: 'Hello again' };
  expect(await visitorSeesBlock()).toBe(false);
  expect(await usage()).toEqual([{ ...news, state: 'draft' }, template]);

  await db.query('update public.content_items set trashed_at = now() where id = $1', [NEWS]);
  expect(await usage()).toEqual([{ ...news, state: 'trashed' }, template]);
});

test('a page and its draft are listed once', async () => {
  await write('manual_news', 'id', NEWS, usingBlock);
  await db.query("insert into public.content_items (id, kind, draft) values ($1, 'news', $2)", [
    NEWS,
    { title: 'Another title', body: usingBlock },
  ]);
  expect(await usage()).toEqual([{ kind: 'news', item_id: NEWS, title: 'Hello', state: 'public' }]);
});

test('changes of a block are in the activity log, and its images count as used', async () => {
  await db.query("insert into public.media_assets (path, type, bytes) values ('admin/robot.jpg', 'image/jpeg', 1)");
  const image = {
    type: 'image',
    attrs: { src: 'https://ref.supabase.co/storage/v1/object/public/media/admin/robot.jpg' },
  };
  await actAs(db, ADMIN);
  await db.query('update public.shared_blocks set document = $1', [{ type: 'doc', content: [image] }]);
  expect((await db.query('select kind, title from public.media_usage()')).rows).toEqual([
    { kind: 'block', title: 'About the robot' },
  ]);
  await db.query('delete from public.shared_blocks');
  const { rows } = await db.query("select action, title from public.admin_activity where kind = 'block' order by id");
  expect(rows.map(({ action, title }) => `${action} ${title}`)).toEqual([
    'created About the robot',
    'changed About the robot',
    'deleted About the robot',
  ]);
});
