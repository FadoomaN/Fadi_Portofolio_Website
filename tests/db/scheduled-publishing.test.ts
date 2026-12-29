import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import {
  ADMIN,
  ADMIN_ID,
  ADMIN_WITHOUT_MFA,
  VISITOR,
  actAs,
  actAsOwner,
  connect,
  createAdmin,
  errorCode,
} from './support';

const NEWS = '50000000-0000-4000-8000-000000000001';
const OTHER = '50000000-0000-4000-8000-000000000002';
const PROJECT = '50000000-0000-4000-8000-000000000003';
const LOG = '50000000-0000-4000-8000-000000000004';
const DOCUMENT = { type: 'doc', content: [{ type: 'paragraph' }] };
const SCHEDULE = "select public.schedule_content('news', $1, $2, $3, $4, $5, null, now() + interval '1 hour', false)";
const argumentsFor = (id: string, slug: string, version = 1) => [
  id,
  version,
  { title: slug },
  { title: slug, slug, summary: '' },
  DOCUMENT,
];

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

const draft = (id: string, slug: string) =>
  db.query("select public.save_content_draft('news', $1, 0, $2)", [id, { title: slug }]);
const live = async (id: string) =>
  (await db.query('select title, status from public.manual_news where id = $1', [id])).rows[0];
const schedules = async () =>
  (await db.query('select item_id, failure from public.content_schedule order by item_id')).rows;

/** Moves the time of everything that is scheduled into the past, and does what the job does every minute. */
async function runJob() {
  await actAsOwner(db);
  await db.query("select set_config('request.jwt.claims', '', true)");
  await db.query("update public.content_schedule set publish_at = now() - interval '1 minute'");
  await db.query('select public.publish_due_content()');
}

describe('publishing at a chosen time', () => {
  test('happens once the time has come, in the name of the owner', async () => {
    await draft(NEWS, 'later');
    await db.query(SCHEDULE, argumentsFor(NEWS, 'later'));
    expect(await live(NEWS)).toBeUndefined();
    await actAsOwner(db);
    await db.query('select public.publish_due_content()');
    expect(await live(NEWS)).toBeUndefined();
    await runJob();
    expect(await live(NEWS)).toEqual({ title: 'later', status: 'published' });
    expect(await schedules()).toEqual([]);
    expect((await db.query("select current_setting('request.jwt.claims') as claims")).rows).toEqual([{ claims: '' }]);
    expect((await db.query('select version, draft from public.content_items where id = $1', [NEWS])).rows).toEqual([
      { version: 2, draft: null },
    ]);
  });

  test('an item cannot change while it waits, and can after cancelling', async () => {
    const save = "select public.save_content_draft('news', $1, 1, '{}')";
    await draft(NEWS, 'later');
    await db.query(SCHEDULE, argumentsFor(NEWS, 'later'));
    expect(await errorCode(db, save, [NEWS])).toBe('CV425');
    expect(await errorCode(db, "select public.trash_content('news', $1, 1)", [NEWS])).toBe('CV425');
    await db.query('delete from public.content_schedule where item_id = $1', [NEWS]);
    expect(await errorCode(db, save, [NEWS])).toBeUndefined();
  });

  test('a used address and an older version are refused when the time is chosen', async () => {
    await db.query("insert into public.manual_news (title, slug) values ('Taken', 'taken')");
    await draft(NEWS, 'taken');
    expect(await errorCode(db, SCHEDULE, argumentsFor(NEWS, 'taken'))).toBe('23505');
    expect(await errorCode(db, SCHEDULE, argumentsFor(NEWS, 'free', 0))).toBe('CV409');
    expect(await schedules()).toEqual([]);
  });

  test('a failure is noted, changes nothing, does not stop the others and lets the owner edit', async () => {
    await draft(NEWS, 'one');
    await draft(OTHER, 'two');
    await db.query(SCHEDULE, argumentsFor(NEWS, 'one'));
    await db.query(SCHEDULE, argumentsFor(OTHER, 'two'));
    await db.query("insert into public.manual_news (title, slug) values ('Quicker', 'one')");
    await runJob();
    expect(await live(NEWS)).toBeUndefined();
    expect(await live(OTHER)).toEqual({ title: 'two', status: 'published' });
    expect(await schedules()).toEqual([{ item_id: NEWS, failure: '23505' }]);
    await actAs(db, ADMIN);
    await db.query("select public.save_content_draft('news', $1, 1, '{}')", [NEWS]);
    expect(await schedules()).toEqual([]);
  });

  test('stops when the one who chose the time is no longer an administrator', async () => {
    await draft(NEWS, 'later');
    await db.query(SCHEDULE, argumentsFor(NEWS, 'later'));
    await actAsOwner(db);
    await db.query('delete from public.admin_users where user_id = $1', [ADMIN_ID]);
    await runJob();
    expect(await live(NEWS)).toBeUndefined();
    expect(await schedules()).toEqual([{ item_id: NEWS, failure: '42501' }]);
  });

  test('is for the owner with MFA, and nobody can run the job', async () => {
    await draft(NEWS, 'later');
    for (const caller of [ADMIN_WITHOUT_MFA, VISITOR]) {
      await actAs(db, caller);
      expect(await errorCode(db, SCHEDULE, argumentsFor(NEWS, 'later'))).toBe('42501');
    }
    await actAs(db, ADMIN);
    for (const job of ['publish_due_content', 'purge_trash'])
      expect(await errorCode(db, `select public.${job}()`)).toBe('42501');
  });
});

test('the trash is emptied after 30 days, except a project with dev logs outside it', async () => {
  await db.query(
    "insert into public.manual_news (id, title, slug) values ($1, 'Old', 'old'), ($2, 'Recent', 'recent')",
    [NEWS, OTHER],
  );
  await db.query(
    "insert into public.threads (id, title, slug, destination) values ($1, 'Robot', 'robot', 'projects')",
    [PROJECT],
  );
  await db.query("insert into public.project_dev_logs (id, project_id, title, slug) values ($1, $2, 'Log', 'log')", [
    LOG,
    PROJECT,
  ]);
  for (const [kind, id] of [
    ['news', NEWS],
    ['news', OTHER],
    ['project', PROJECT],
  ])
    await db.query('select public.trash_content($1, $2, 0)', [kind, id]);
  await actAsOwner(db);
  await db.query("update public.content_items set trashed_at = now() - interval '31 days' where id <> $1", [OTHER]);
  await db.query("update public.content_items set trashed_at = now() - interval '29 days' where id = $1", [OTHER]);
  await db.query('select public.purge_trash()');
  expect(await live(NEWS)).toBeUndefined();
  expect(await live(OTHER)).toBeDefined();
  expect((await db.query('select id from public.threads where id = $1', [PROJECT])).rowCount).toBe(1);

  await db.query("insert into public.content_items (id, kind, trashed_at) values ($1, 'devlog', now())", [LOG]);
  await db.query('select public.purge_trash()');
  expect((await db.query('select id from public.threads where id = $1', [PROJECT])).rowCount).toBe(0);
});

describe('an item that is recovered while the trash is emptied', () => {
  // The two connections see each other only after a commit, so this test cleans up after itself.
  let owner: pg.Client;
  beforeEach(async () => {
    await db.query('rollback');
    owner = await connect();
    await db.query(
      "insert into public.threads (id, title, slug, destination) values ($1, 'Robot', 'purge-robot', 'projects')",
      [PROJECT],
    );
    await db.query(
      "insert into public.project_dev_logs (id, project_id, title, slug) values ($1, $2, 'Log', 'purge-log')",
      [LOG, PROJECT],
    );
    await db.query("insert into public.manual_news (id, title, slug) values ($1, 'Old', 'purge-old')", [NEWS]);
    await db.query(
      `insert into public.content_items (id, kind, trashed_at) values
      ($1, 'project', now() - interval '31 days'), ($2, 'devlog', now() - interval '31 days'), ($3, 'news', now() - interval '31 days')`,
      [PROJECT, LOG, NEWS],
    );
  });
  afterEach(async () => {
    await owner.end();
    await db.query('delete from public.threads where id = $1', [PROJECT]);
    await db.query('delete from public.manual_news where id = $1', [NEWS]);
    await db.query('delete from public.content_items where id = any ($1)', [[PROJECT, LOG, NEWS]]);
  });

  test.each([
    ['news', NEWS, 'manual_news', NEWS],
    ['a dev log', LOG, 'threads', PROJECT],
  ])('stays: %s', async (_, recovered, table, kept) => {
    await owner.query('begin');
    await owner.query('update public.content_items set trashed_at = null where id = $1', [recovered]);
    const purge = db.query('select public.purge_trash()');
    await new Promise((resolve) => {
      setTimeout(resolve, 200);
    });
    await owner.query('commit');
    await purge;
    expect((await db.query(`select id from public.${table} where id = $1`, [kept])).rowCount).toBe(1);
    expect((await db.query('select id from public.content_items where id = $1', [recovered])).rowCount).toBe(1);
  });
});
