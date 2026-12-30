import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { actAs, actAsOwner, connect } from './support';

const THREAD = randomUUID();
const STORY = randomUUID();
const ENTRY = randomUUID();
const VISITOR = randomUUID();

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await db.query(
    "insert into public.threads (id, title, slug, destination, status) values ($1, 'T', 'held', 'journey', 'published')",
    [THREAD],
  );
  await db.query(
    "insert into public.thread_subthreads (id, thread_id, title, slug, status) values ($1, $2, 'S', 'story', 'published')",
    [STORY, THREAD],
  );
  await db.query(
    `insert into public.thread_entries (id, thread_id, subthread_id, title, published_on, status)
    values ($1, $2, $3, 'S', '2026-01-01', 'published')`,
    [ENTRY, THREAD, STORY],
  );
  await actAs(db, { role: 'service_role' });
});
afterEach(() => db.query('rollback'));

async function send(request: string, isHeld?: boolean) {
  const values = [ENTRY, VISITOR, 'Reader', 'Hello', request];
  const held = isHeld === undefined ? '' : `, p_held => ${isHeld}`;
  const { rows } = await db.query(`select public.publish_checked_comment($1, $2, $3, $4, $5${held}) as answer`, values);
  return rows[0].answer;
}

test('a comment is published at once, also when the caller knows nothing about holding', async () => {
  expect(await send(randomUUID())).toMatchObject({ held: false, commentCount: 1, comments: [{ body: 'Hello' }] });
});

test('a held comment is not shown until the owner lets it through', async () => {
  const request = randomUUID();
  expect(await send(request, true)).toMatchObject({ held: true, commentCount: 0, comments: [] });
  // Sent again after a lost answer, while the rules have changed.
  expect(await send(request, false)).toMatchObject({ held: true, commentCount: 0 });

  await actAsOwner(db);
  await db.query("update public.entry_comments set status = 'published' where request_id = $1", [request]);
  await actAs(db, { role: 'service_role' });
  expect(await send(request, true)).toMatchObject({ held: false, commentCount: 1 });
});
