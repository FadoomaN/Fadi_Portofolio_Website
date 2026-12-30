import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { ADMIN, actAs, actAsOwner, connect, createAdmin, errorCode } from './support';

const THREAD = randomUUID();
const ENTRY = randomUUID();
const STORY = randomUUID();

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await createAdmin(db);
  await db.query("insert into public.threads (id, title, slug, destination) values ($1, 'T', 'weekly', 'journey')", [
    THREAD,
  ]);
  await db.query("insert into public.thread_subthreads (id, thread_id, title, slug) values ($1, $2, 'Karate', 's')", [
    STORY,
    THREAD,
  ]);
  await db.query(
    `insert into public.thread_entries (id, thread_id, subthread_id, title, published_on)
    values ($1, $2, $3, 'S', '2026-01-01')`,
    [ENTRY, THREAD, STORY],
  );
});
afterEach(() => db.query('rollback'));

const lastSummary = (when: string) => db.query(`update public.owner_notifications set summarized_until = ${when}`);

const like = (value: number, when: string) =>
  db.query(
    `insert into public.entry_reactions (entry_id, visitor_hash, value, updated_at) values ($1, $2, $3, ${when})`,
    [ENTRY, randomUUID(), value],
  );

const comment = (status: string, when: string) =>
  db.query(
    `insert into public.entry_comments (entry_id, visitor_hash, request_id, author_name, body, status, created_at)
    values ($1, $2, $3, 'Reader', 'Hello', $4, ${when})`,
    [ENTRY, randomUUID(), randomUUID(), status],
  );

async function due() {
  await actAs(db, { role: 'service_role' });
  const { rows } = await db.query('select public.weekly_summary_due() as summary');
  await actAsOwner(db);
  return rows[0].summary;
}

test('counts what happened since the last summary, for each story', async () => {
  await lastSummary("now() - interval '20 days'");
  const duringThePeriod = "now() - interval '10 days'";
  await like(1, duringThePeriod);
  await like(1, duringThePeriod);
  await like(-1, duringThePeriod);
  await comment('published', duringThePeriod);
  await comment('pending', duringThePeriod);
  await comment('rejected', duringThePeriod);
  await like(1, "now() - interval '30 days'");
  await like(1, "now() + interval '1 minute'");

  expect((await due()).pages).toEqual([{ title: 'Karate', likes: 2, dislikes: 1, comments: 2, waiting: 1 }]);
});

test('counts projects and threads by their own title', async () => {
  await lastSummary("now() - interval '20 days'");
  await db.query(
    `insert into public.entry_reactions (thread_id, visitor_hash, value, updated_at)
    values ($1, 'hash', 1, now() - interval '10 days')`,
    [THREAD],
  );
  expect((await due()).pages).toEqual([{ title: 'T', likes: 1, dislikes: 0, comments: 0, waiting: 0 }]);
});

test('ends on the latest Monday at eight in Sweden, and is due once', async () => {
  await lastSummary("now() - interval '20 days'");
  const { until, pages } = await due();
  expect(pages).toEqual([]);
  const { rows } = await db.query(
    `select to_char($1::timestamptz at time zone 'Europe/Stockholm', 'ID HH24:MI') as moment,
      $1::timestamptz <= now() and $1::timestamptz > now() - interval '7 days 2 hours' as is_latest`,
    [until],
  );
  expect(rows).toEqual([{ moment: '1 08:00', is_latest: true }]);

  await actAs(db, { role: 'service_role' });
  await db.query('update public.owner_notifications set summarized_until = $1', [until]);
  await actAsOwner(db);
  expect(await due()).toBeNull();
});

test('is not due while it is turned off, and starts again from the day it is turned on', async () => {
  await lastSummary("now() - interval '90 days'");
  await actAs(db, ADMIN);
  await db.query('update public.owner_notifications set weekly_summary = false');
  expect(await due()).toBeNull();
  await actAs(db, ADMIN);
  await db.query('update public.owner_notifications set weekly_summary = true');
  expect(await due()).toBeNull();
});

test('keeps the earlier address until it is told, whoever changes it', async () => {
  const pending = async () =>
    (await db.query('select earlier_email, tell_earlier from public.owner_notifications')).rows[0];
  await db.query("update public.owner_notifications set email = 'a@example.test'");
  expect(await pending()).toEqual({ earlier_email: null, tell_earlier: true });
  await db.query('update public.owner_notifications set tell_earlier = false');

  await actAs(db, ADMIN);
  await db.query("update public.owner_notifications set email = 'b@example.test'");
  await db.query("update public.owner_notifications set email = 'c@example.test'");
  expect(await errorCode(db, 'update public.owner_notifications set tell_earlier = false')).toBe('42501');
  await actAsOwner(db);
  expect(await pending()).toEqual({ earlier_email: 'a@example.test', tell_earlier: true });
});

test('sending a summary changes nothing that the owner edits', async () => {
  await db.query("update public.owner_notifications set updated_at = '2020-01-01', summarized_until = now()");
  const { rows } = await db.query("select updated_at = '2020-01-01' as same from public.owner_notifications");
  expect(rows).toEqual([{ same: true }]);
  expect((await db.query("select 1 from public.admin_activity where kind = 'notifications'")).rowCount).toBe(0);
});
