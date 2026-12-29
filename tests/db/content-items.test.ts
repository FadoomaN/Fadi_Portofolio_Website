import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { ADMIN, ADMIN_WITHOUT_MFA, VISITOR, actAs, actAsOwner, actingAs, connect, createAdmin, errorCode } from './support';

const ID = '20000000-0000-4000-8000-000000000001';
const LOG = '20000000-0000-4000-8000-000000000002';
const NEWS = '20000000-0000-4000-8000-000000000003';
const document = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });
const project = {
  title: 'Robot', slug: 'robot', description: 'A robot', category: 'Embedded', tags: ['C'],
  project_version: '1.0', project_started_on: '2026-01-31',
};
const log = { project_id: ID, title: 'First run', slug: 'first-run', summary: '', entry_date: '2026-02-01' };
const news = { title: 'Hello', slug: 'hello', summary: 'Short', media_position_x: 0, media_position_y: 100 };

const SAVE = 'select version from public.save_content_draft($1, $2, $3, $4)';
const PUBLISH = 'select public.publish_content($1, $2, $3, $4, $5, $6) as saved';

let db: pg.Client;
beforeAll(async () => { db = await connect(); });
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await createAdmin(db);
  await actAs(db, ADMIN);
});
afterEach(() => db.query('rollback'));

const saveDraft = async (kind: string, id: string, version: number, title = 'Draft') =>
  (await db.query(SAVE, [kind, id, version, { title }])).rows[0].version;
const publish = async (kind: string, id: string, version: number, fields: object, text = 'Hello') =>
  (await db.query(PUBLISH, [kind, id, version, { title: text }, fields, document(text)])).rows[0].saved;
const change = async (name: string, kind: string, id: string, version: number) =>
  (await db.query(`select * from public.${name}($1, $2, $3)`, [kind, id, version])).rows[0];
const one = async (sql: string, values: unknown[] = []) => (await db.query(sql, values)).rows[0];
const visible = (table: string, id: string) =>
  actingAs(db, VISITOR, async () => (await db.query(`select 1 from public.${table} where id = $1`, [id])).rowCount);

describe('drafts', () => {
  test('a draft is kept apart from the live tables', async () => {
    expect(await saveDraft('project', ID, 0)).toBe(1);
    expect(await saveDraft('project', ID, 1, 'Second')).toBe(2);
    expect((await one('select draft from content_items where id = $1', [ID])).draft).toEqual({ title: 'Second' });
    expect(await one('select 1 from threads where id = $1', [ID])).toBeUndefined();
  });

  test('a draft based on an older version changes nothing', async () => {
    await saveDraft('news', NEWS, 0, 'Mine');
    expect(await errorCode(db, SAVE, ['news', NEWS, 0, { title: 'Theirs' }])).toBe('CV409');
    expect((await one('select draft from content_items where id = $1', [NEWS])).draft).toEqual({ title: 'Mine' });
  });

  test('an ID cannot be used for another kind of content', async () => {
    await saveDraft('news', NEWS, 0);
    expect(await errorCode(db, SAVE, ['project', NEWS, 1, {}])).toBe('P0002');
  });

  test('discarding returns to the live version', async () => {
    await publish('news', NEWS, 0, news);
    await saveDraft('news', NEWS, 1);
    expect(await change('discard_content_draft', 'news', NEWS, 2)).toMatchObject({ version: 3, draft: null });
    expect((await one('select title from manual_news where id = $1', [NEWS])).title).toBe('Hello');
  });
});

describe('publishing', () => {
  test('creates the live row under the same ID and clears the draft', async () => {
    await saveDraft('project', ID, 0);
    expect(await publish('project', ID, 1, project)).toMatchObject({ version: 2, slug: 'robot', redirectedFrom: null });
    expect(await one('select title, status, destination, document from threads where id = $1', [ID]))
      .toEqual({ title: 'Robot', status: 'published', destination: 'projects', document: document('Hello') });
    expect((await one('select draft from content_items where id = $1', [ID])).draft).toBeNull();
    expect(await visible('threads', ID)).toBe(1);
  });

  test('a later draft leaves the live page alone', async () => {
    await publish('news', NEWS, 0, news);
    await saveDraft('news', NEWS, 1, 'Unfinished');
    expect(await one('select title, status, summary, media_position_x from manual_news where id = $1', [NEWS]))
      .toEqual({ title: 'Hello', status: 'published', summary: 'Short', media_position_x: 0 });
  });

  test('a project that is not ready changes nothing', async () => {
    await saveDraft('project', ID, 0);
    expect(await errorCode(db, PUBLISH, ['project', ID, 1, {}, { ...project, tags: [] }, document('')])).toBe('22023');
    expect(await one('select 1 from threads where id = $1', [ID])).toBeUndefined();
    expect((await one('select version from content_items where id = $1', [ID])).version).toBe(1);
  });

  test('an address in use is refused', async () => {
    await publish('news', NEWS, 0, news);
    expect(await errorCode(db, PUBLISH, ['news', LOG, 0, {}, news, document('')])).toBe('23505');
  });

  test('a dev log belongs to its project', async () => {
    await publish('project', ID, 0, project);
    await publish('devlog', LOG, 0, log);
    expect(await one('select project_id, status from project_dev_logs where id = $1', [LOG])).toEqual({ project_id: ID, status: 'published' });
  });

  test('keeps the newest 30 versions', async () => {
    for (let version = 0; version < 32; version += 1) await publish('news', NEWS, version, news, `v${version}`);
    const { rows } = await db.query("select snapshot->>'title' as title from content_revisions where item_id = $1 order by created_at", [NEWS]);
    expect(rows).toHaveLength(30);
    expect([rows[0].title, rows[29].title]).toEqual(['v2', 'v31']);
  });
});

describe('addresses', () => {
  const redirects = async () => (await db.query('select slug from content_redirects order by slug')).rows.map((row) => row.slug);

  test('changing the address of a live item keeps the old one working', async () => {
    await publish('project', ID, 0, project);
    expect(await publish('project', ID, 1, { ...project, slug: 'robot-arm' })).toMatchObject({ slug: 'robot-arm', redirectedFrom: 'robot' });
    expect(await redirects()).toEqual(['robot']);
    // Going back must not leave an address that redirects to itself.
    await publish('project', ID, 2, project);
    expect(await redirects()).toEqual(['robot-arm']);
  });

  test('the old address of an unpublished item is not public', async () => {
    await publish('news', NEWS, 0, news);
    await publish('news', NEWS, 1, { ...news, slug: 'hello-again' });
    const count = () => actingAs(db, VISITOR, async () => (await db.query('select 1 from public.content_redirects')).rowCount);
    expect(await count()).toBe(1);
    await change('unpublish_content', 'news', NEWS, 2);
    expect(await count()).toBe(0);
  });
});

describe('unpublishing and trash', () => {
  test('an unpublished item leaves the site and can be published again', async () => {
    await publish('news', NEWS, 0, news);
    await change('unpublish_content', 'news', NEWS, 1);
    expect(await visible('manual_news', NEWS)).toBe(0);
    await publish('news', NEWS, 2, news);
    expect(await visible('manual_news', NEWS)).toBe(1);
  });

  test('something that was never published cannot be unpublished', async () => {
    await saveDraft('news', NEWS, 0);
    expect(await errorCode(db, 'select public.unpublish_content($1, $2, $3)', ['news', NEWS, 1])).toBe('P0002');
  });

  test('a trashed project hides its dev logs, and both can come back', async () => {
    await publish('project', ID, 0, project);
    await publish('devlog', LOG, 0, log);
    expect((await change('trash_content', 'project', ID, 1)).trashed_at).toBeTruthy();
    expect([await visible('threads', ID), await visible('project_dev_logs', LOG)]).toEqual([0, 0]);
    expect(await errorCode(db, SAVE, ['project', ID, 2, {}])).toBe('22023');
    expect(await errorCode(db, PUBLISH, ['project', ID, 2, {}, project, document('')])).toBe('22023');

    expect((await change('recover_content', 'project', ID, 2)).trashed_at).toBeNull();
    expect(await visible('threads', ID)).toBe(0);
    await publish('project', ID, 3, project);
    expect([await visible('threads', ID), await visible('project_dev_logs', LOG)]).toEqual([1, 1]);
  });

  test('an unknown item cannot be trashed', async () => {
    expect(await errorCode(db, 'select public.trash_content($1, $2, $3)', ['news', NEWS, 0])).toBe('P0002');
  });
});

describe('the earlier editors', () => {
  test('saving blocks or text shows them instead of the older document', async () => {
    await publish('project', ID, 0, project);
    await publish('devlog', LOG, 0, log);
    await publish('news', NEWS, 0, news);
    const block = JSON.stringify([{ type: 'text', data: { text: 'Newer' } }]);
    await db.query("select public.save_project($1, '{}', $2)", [ID, block]);
    await db.query("select public.save_project_dev_log($1, $2, '{}', $3)", [LOG, ID, block]);
    await db.query("update public.manual_news set body = 'Newer' where id = $1", [NEWS]);
    for (const table of ['threads', 'project_dev_logs', 'manual_news']) {
      expect((await one(`select document from public.${table} where document is not null limit 1`)), table).toBeUndefined();
    }
  });

  test('removing the last block empties the page', async () => {
    await publish('project', ID, 0, project);
    await db.query("insert into public.project_blocks (project_id, type) values ($1, 'text')", [ID]);
    await publish('project', ID, 1, project);
    expect((await one('select document from public.threads where id = $1', [ID])).document).toEqual(document('Hello'));
    await db.query("select public.save_project($1, '{}', '[]')", [ID]);
    expect((await one('select document from public.threads where id = $1', [ID])).document).toBeNull();
    await db.query('delete from public.threads where id = $1', [ID]);
  });

  test('saving other fields keeps the document', async () => {
    await publish('news', NEWS, 0, news);
    await db.query("update public.manual_news set title = 'Renamed' where id = $1", [NEWS]);
    expect((await one('select document from public.manual_news where id = $1', [NEWS])).document).toEqual(document('Hello'));
  });
});

test.each([['a visitor', VISITOR], ['the owner without MFA', ADMIN_WITHOUT_MFA]])('%s cannot save, publish or trash', async (_, caller) => {
  await publish('news', NEWS, 0, news);
  await actAs(db, caller);
  expect(await errorCode(db, SAVE, ['news', NEWS, 1, {}])).toBe('42501');
  expect(await errorCode(db, PUBLISH, ['news', NEWS, 1, {}, news, document('')])).toBe('42501');
  expect(await errorCode(db, 'select public.trash_content($1, $2, $3)', ['news', NEWS, 1])).toBe('42501');
  expect(await errorCode(db, 'select public.archive_live_content($1, $2)', ['news', NEWS])).toBe(caller === VISITOR ? '42501' : undefined);
  await actAsOwner(db);
  expect((await one('select status from manual_news where id = $1', [NEWS])).status).toBe('published');
});
