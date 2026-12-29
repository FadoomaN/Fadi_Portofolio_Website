import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { ADMIN, VISITOR, actAs, actAsOwner, connect, createAdmin, errorCode } from './support';

const address = (name: string) => `https://ref.supabase.co/storage/v1/object/public/media/admin/${name}.jpg`;
const THREAD = '30000000-0000-4000-8000-000000000001';
const STORY = '30000000-0000-4000-8000-000000000002';
const NEWS = '30000000-0000-4000-8000-000000000003';

let db: pg.Client;
beforeAll(async () => { db = await connect(); });
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await createAdmin(db);
  await actAs(db, ADMIN);
});
afterEach(() => db.query('rollback'));

const usage = async (name: string) =>
  (await db.query('select state, kind, title from public.media_usage() where path = $1 order by state desc, kind', [`admin/${name}.jpg`])).rows;

test('finds images in every kind of content', async () => {
  const image = (name: string) => ({ type: 'doc', content: [{ type: 'image', attrs: { src: address(name) } }] });
  const richText = JSON.stringify({ type: 'doc', content: [{ type: 'image', attrs: { src: address('body') } }] });
  await db.query("insert into public.threads (id, title, slug, destination, cover_media_reference, status) values ($1, 'Karate', 'karate', 'journey', $2, 'published')", [THREAD, address('thread')]);
  await db.query("insert into public.thread_subthreads (id, thread_id, title, slug, cover_media_reference) values ($1, $2, 'Belt', 'belt', $3)", [STORY, THREAD, address('cover')]);
  await db.query("insert into public.thread_entries (thread_id, subthread_id, title, published_on, document) values ($1, $2, 'Belt', '2026-01-01', $3)", [THREAD, STORY, image('document')]);
  await db.query("insert into public.manual_news (id, title, slug, body) values ($1, 'Hello', 'hello', $2)", [NEWS, richText]);
  await db.query("update public.about_content set media_reference = $1", [address('about')]);
  await db.query('select public.save_content_draft($1, $2, 0, $3)', ['news', NEWS, { title: 'Draft', cover: { src: address('draft') } }]);
  await db.query('select public.set_content_aside($1, $2, $3)', ['news', NEWS, { title: 'Old', cover: { src: address('old') } }]);

  expect(await usage('thread')).toEqual([{ state: 'live', kind: 'thread', title: 'Karate' }]);
  for (const name of ['cover', 'document']) expect(await usage(name)).toEqual([{ state: 'live', kind: 'journey', title: 'Belt' }]);
  expect(await usage('body')).toEqual([{ state: 'live', kind: 'news', title: 'Hello' }]);
  expect(await usage('about')).toEqual([{ state: 'live', kind: 'about', title: 'About' }]);
  expect(await usage('draft')).toEqual([{ state: 'draft', kind: 'news', title: 'Draft' }]);
  expect(await usage('old')).toEqual([{ state: 'history', kind: 'news', title: 'Old' }]);
  expect(await usage('unused')).toEqual([]);
});

test('the home page feed drops an image that was deleted', async () => {
  await db.query("insert into public.threads (id, title, slug, destination, status) values ($1, 'Karate', 'karate', 'journey', 'published')", [THREAD]);
  await db.query("insert into public.thread_subthreads (id, thread_id, title, slug, cover_media_reference, status) values ($1, $2, 'Belt', 'belt', $3, 'published')", [STORY, THREAD, address('cover')]);
  await db.query("insert into public.media_assets (path, type, bytes) values ('admin/cover.jpg', 'image/jpeg', 1), ('admin/other.jpg', 'image/jpeg', 1)");
  const shown = async () => (await db.query('select media_reference from public.journey_activity where subthread_id = $1', [STORY])).rows[0].media_reference;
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
