import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { ADMIN, ADMIN_WITHOUT_MFA, VISITOR, actAs, actAsOwner, connect, createAdmin, errorCode } from './support';

const PROJECT = '40000000-0000-4000-8000-000000000001';
const LOG = '40000000-0000-4000-8000-000000000002';
const LOG_DRAFT = '40000000-0000-4000-8000-000000000003';
const THREAD = '40000000-0000-4000-8000-000000000004';
const STORY = '40000000-0000-4000-8000-000000000005';
const NEWS = '40000000-0000-4000-8000-000000000006';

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

const count = async (table: string, column: string, id: string) =>
  Number((await db.query(`select count(*) from public.${table} where ${column} = $1`, [id])).rows[0].count);
const versionOf = async (id: string) =>
  (await db.query('select version from public.content_items where id = $1', [id])).rows[0]?.version ?? 0;
const trash = async (kind: string, id: string) =>
  db.query('select public.trash_content($1, $2, $3)', [kind, id, await versionOf(id)]);
const DELETE = 'select public.delete_content($1, $2, $3)';
const remove = async (kind: string, id: string) => db.query(DELETE, [kind, id, await versionOf(id)]);

describe('deleting from the trash', () => {
  test('removes the live row, the history and the earlier addresses', async () => {
    await db.query(
      "insert into public.manual_news (id, title, slug, status) values ($1, 'Hello', 'hello', 'published')",
      [NEWS],
    );
    await db.query("insert into public.content_events (kind, item_id, event) values ('news', $1, 'published')", [NEWS]);
    await db.query('select public.set_content_aside($1, $2, $3)', ['news', NEWS, { title: 'Old' }]);
    await db.query("insert into public.content_redirects (kind, slug, item_id) values ('news', 'earlier', $1)", [NEWS]);
    await trash('news', NEWS);
    await remove('news', NEWS);
    for (const [table, column] of [
      ['manual_news', 'id'],
      ['content_items', 'id'],
      ['content_revisions', 'item_id'],
      ['content_redirects', 'item_id'],
      ['content_events', 'item_id'],
    ])
      expect(await count(table, column, NEWS), table).toBe(0);
  });

  test('takes the comments of a story with it, and leaves the thread', async () => {
    await db.query(
      "insert into public.threads (id, title, slug, destination) values ($1, 'Karate', 'karate', 'journey')",
      [THREAD],
    );
    await db.query(
      "insert into public.thread_subthreads (id, thread_id, title, slug) values ($1, $2, 'Belt', 'belt')",
      [STORY, THREAD],
    );
    await db.query(
      "insert into public.thread_entries (thread_id, subthread_id, title, published_on) values ($1, $2, 'Belt', '2026-01-01')",
      [THREAD, STORY],
    );
    await trash('journey', STORY);
    await remove('journey', STORY);
    expect(await count('thread_entries', 'subthread_id', STORY)).toBe(0);
    expect(await count('threads', 'id', THREAD)).toBe(1);
  });

  test('refuses an item outside the trash, and an older version', async () => {
    await db.query("insert into public.manual_news (id, title, slug) values ($1, 'Hello', 'hello')", [NEWS]);
    expect(await errorCode(db, DELETE, ['news', NEWS, 0])).toBe('CV424');
    await trash('news', NEWS);
    expect(await errorCode(db, DELETE, ['news', NEWS, 0])).toBe('CV409');
    expect(await count('manual_news', 'id', NEWS)).toBe(1);
  });

  test('keeps a project until all its dev logs are in the trash', async () => {
    await db.query(
      "insert into public.threads (id, title, slug, destination) values ($1, 'Robot', 'robot', 'projects')",
      [PROJECT],
    );
    await db.query("insert into public.project_dev_logs (id, project_id, title, slug) values ($1, $2, 'Log', 'log')", [
      LOG,
      PROJECT,
    ]);
    await db.query('select public.save_content_draft($1, $2, 0, $3)', [
      'devlog',
      LOG_DRAFT,
      { title: 'Draft', fields: { projectId: PROJECT } },
    ]);
    await trash('project', PROJECT);
    const refused = async () => errorCode(db, DELETE, ['project', PROJECT, await versionOf(PROJECT)]);
    expect(await refused()).toBe('CV423');
    await trash('devlog', LOG);
    expect(await refused()).toBe('CV423');
    expect(await count('project_dev_logs', 'id', LOG)).toBe(1);
    await trash('devlog', LOG_DRAFT);
    await remove('project', PROJECT);
    for (const id of [PROJECT, LOG, LOG_DRAFT]) expect(await count('content_items', 'id', id)).toBe(0);
    expect(await count('threads', 'id', PROJECT)).toBe(0);
  });

  test('is for the owner with MFA', async () => {
    await db.query(
      "insert into public.manual_news (id, title, slug, status) values ($1, 'Hello', 'hello', 'published')",
      [NEWS],
    );
    await trash('news', NEWS);
    await actAs(db, ADMIN_WITHOUT_MFA);
    expect(await errorCode(db, DELETE, ['news', NEWS, 1])).toBe('42501');
    await errorCode(db, "select public.remove_content('news', $1)", [NEWS]);
    await actAs(db, VISITOR);
    expect(await errorCode(db, "select public.remove_content('news', $1)", [NEWS])).toBe('42501');
    await actAsOwner(db);
    expect(await count('manual_news', 'id', NEWS)).toBe(1);
  });
});

describe('categories', () => {
  const add = async (name: string) =>
    (await db.query('insert into public.journey_categories (name, slug) values ($1, lower($1)) returning id', [name]))
      .rows[0].id as string;

  test('a new name reaches the journey threads, and not the projects', async () => {
    const id = await add('Sporttest');
    await db.query(
      "insert into public.threads (id, title, slug, destination, category) values ($1, 'A', 'a-thread', 'journey', 'Sporttest'), ($2, 'B', 'b-project', 'projects', 'Sporttest')",
      [THREAD, PROJECT],
    );
    await db.query('select public.rename_category($1, $2, $3)', [id, 'Movement', 'movement']);
    const { rows } = await db.query('select category from public.threads where id = any ($1) order by title', [
      [THREAD, PROJECT],
    ]);
    expect(rows).toEqual([{ category: 'Movement' }, { category: 'Sporttest' }]);
  });

  test('one that a thread uses cannot be deleted', async () => {
    const [used, unused] = [await add('Used'), await add('Unused')];
    await db.query(
      "insert into public.threads (id, title, slug, destination, category) values ($1, 'A', 'a-thread', 'journey', 'Used')",
      [THREAD],
    );
    const { rows } = await db.query('delete from public.journey_categories where id = any ($1) returning id', [
      [used, unused],
    ]);
    expect(rows).toEqual([{ id: unused }]);
  });

  test('are sorted as asked, only by the owner', async () => {
    const [first, second] = [await add('First'), await add('Second')];
    const order = async () =>
      (
        await db.query('select id from public.journey_categories where id = any ($1) order by sort_order', [
          [first, second],
        ])
      ).rows.map(({ id }) => id);
    await db.query('select public.sort_categories($1)', [[second, first]]);
    expect(await order()).toEqual([second, first]);
    await actAs(db, ADMIN_WITHOUT_MFA);
    await db.query('select public.sort_categories($1)', [[first, second]]);
    expect(await order()).toEqual([second, first]);
  });
});

describe('earlier addresses of a thread', () => {
  const move = (slug: string) => db.query('update public.threads set slug = $1 where id = $2', [slug, THREAD]);
  const addresses = async () =>
    (await db.query('select slug from public.thread_redirects where thread_id = $1 order by slug', [THREAD])).rows.map(
      ({ slug }) => slug,
    );

  test('are kept once visitors have seen them, and freed when used again', async () => {
    await db.query("insert into public.threads (id, title, slug, destination) values ($1, 'A', 'one', 'journey')", [
      THREAD,
    ]);
    await move('two');
    expect(await addresses()).toEqual([]);
    await db.query("update public.threads set status = 'published' where id = $1", [THREAD]);
    await move('three');
    await move('four');
    expect(await addresses()).toEqual(['three', 'two']);
    await move('two');
    expect(await addresses()).toEqual(['four', 'three']);
    await db.query("insert into public.threads (title, slug, destination) values ('B', 'three', 'journey')");
    expect(await addresses()).toEqual(['four']);
  });
});
