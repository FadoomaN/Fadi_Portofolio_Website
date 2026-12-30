import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { VISITOR, actAs, actAsOwner, connect } from './support';

const PROJECT = randomUUID();
const THREAD = randomUUID();
const STORY = randomUUID();
const ENTRY = randomUUID();
const PAGES = [
  ['project', PROJECT],
  ['thread', THREAD],
  ['story', ENTRY],
];

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await db.query(
    `insert into public.threads (id, title, slug, destination, status) values
      ($1, 'Lamp', 'lamp', 'projects', 'published'), ($2, 'Judo', 'judo', 'journey', 'published')`,
    [PROJECT, THREAD],
  );
  await db.query(
    "insert into public.thread_subthreads (id, thread_id, title, slug, status) values ($1, $2, 'Belt', 'belt', 'published')",
    [STORY, THREAD],
  );
  await db.query(
    `insert into public.thread_entries (id, thread_id, subthread_id, title, published_on, status)
    values ($1, $2, $3, 'Belt', '2026-01-01', 'published')`,
    [ENTRY, THREAD, STORY],
  );
  await actAs(db, { role: 'service_role' });
});
afterEach(() => db.query('rollback'));

/** Runs a query that may fail, without ending the transaction of the test. */
async function answerOf(query: string, values: unknown[]) {
  await db.query('savepoint attempt');
  try {
    return (await db.query(query, values)).rows[0].answer;
  } catch (reason) {
    await db.query('rollback to attempt');
    return (reason as pg.DatabaseError).code;
  }
}

const react = (kind: string, id: string, visitor: string, value: number) =>
  answerOf('select public.save_reaction($1, $2, $3, $4) as answer', [kind, id, visitor, value]);

type Written = { visitor?: string; body?: string; request?: string; isHeld?: boolean };
const write = (kind: string, id: string, { visitor, body, request, isHeld }: Written = {}) =>
  answerOf("select public.save_comment($1, $2, $3, 'Reader', $4, $5, $6) as answer", [
    kind,
    id,
    visitor ?? randomUUID(),
    body ?? 'Hello',
    request ?? randomUUID(),
    isHeld ?? false,
  ]);

const read = (kind: string, id: string) => answerOf('select public.page_feedback($1, $2) as answer', [kind, id]);

async function checkedVisitor() {
  const visitor = randomUUID();
  await db.query('select public.remember_checked_visitor($1)', [visitor]);
  return visitor;
}

describe.each(PAGES)('on a %s', (kind, id) => {
  test('a visitor likes, changes their mind and takes it back', async () => {
    const visitor = await checkedVisitor();
    expect(await react(kind, id, visitor, 1)).toMatchObject({ likes: 1, dislikes: 0, vote: 1 });
    expect(await react(kind, id, visitor, 1)).toMatchObject({ likes: 1, dislikes: 0, vote: 1 });
    expect(await react(kind, id, visitor, -1)).toMatchObject({ likes: 0, dislikes: 1, vote: -1 });
    expect(await react(kind, id, await checkedVisitor(), 1)).toMatchObject({ likes: 1, dislikes: 1, vote: 1 });
    expect(await react(kind, id, visitor, 0)).toMatchObject({ likes: 1, dislikes: 0, vote: 0 });
  });

  test('a comment is published at once, and a held one waits', async () => {
    expect(await write(kind, id)).toMatchObject({ held: false, commentCount: 1, comments: [{ body: 'Hello' }] });
    expect(await write(kind, id, { isHeld: true })).toMatchObject({ held: true, commentCount: 1 });
  });

  test('visitors read the published comments, never who wrote them', async () => {
    await write(kind, id);
    await write(kind, id, { isHeld: true });
    await actAs(db, VISITOR);
    expect((await db.query('select body from public.entry_comments')).rows).toEqual([{ body: 'Hello' }]);
    expect(JSON.stringify(await read(kind, id))).not.toMatch(/visitor|request/);
  });
});

test('feedback stays on its own page', async () => {
  const visitor = await checkedVisitor();
  await react('project', PROJECT, visitor, 1);
  await write('thread', THREAD);
  expect(await read('project', PROJECT)).toMatchObject({ likes: 1, commentCount: 0 });
  expect(await read('thread', THREAD)).toMatchObject({ likes: 0, commentCount: 1 });
  expect(await read('story', ENTRY)).toMatchObject({ likes: 0, commentCount: 0 });
});

test('a reaction needs the check for people, which counts for a day', async () => {
  expect(await react('project', PROJECT, randomUUID(), 1)).toBe('HC001');
  const visitor = await checkedVisitor();
  await db.query("update public.checked_visitors set checked_at = now() - interval '25 hours'");
  expect(await react('project', PROJECT, visitor, 1)).toBe('HC001');
});

test('a page that visitors cannot open takes no feedback', async () => {
  const visitor = await checkedVisitor();
  expect(await react('thread', PROJECT, visitor, 1)).toBe('P0002');
  expect(await react('project', THREAD, visitor, 1)).toBe('P0002');
  await db.query("update public.threads set status = 'archived'");
  for (const [kind, id] of PAGES) {
    expect(await react(kind, id, visitor, 1)).toBe('P0002');
    expect(await write(kind, id)).toBe('P0002');
    expect(await read(kind, id)).toBe('P0002');
  }
});

test('comments leave the site together with their page', async () => {
  await write('project', PROJECT);
  await db.query("update public.threads set status = 'archived' where id = $1", [PROJECT]);
  await actAs(db, VISITOR);
  expect((await db.query('select body from public.entry_comments')).rows).toEqual([]);
});

test('the owner can close the comments of a page, and reactions go on', async () => {
  await db.query('update public.threads set comments_enabled = false where id = $1', [PROJECT]);
  expect(await write('project', PROJECT)).toBe('22023');
  expect(await react('project', PROJECT, await checkedVisitor(), 1)).toMatchObject({
    likes: 1,
    commentsEnabled: false,
  });
});

describe('against spam', () => {
  test('the same request is stored once, and keeps its state', async () => {
    const again = { visitor: randomUUID(), request: randomUUID() };
    expect(await write('project', PROJECT, { ...again, isHeld: true })).toMatchObject({ held: true });
    expect(await write('project', PROJECT, again)).toMatchObject({ held: true, commentCount: 0 });
  });

  test('a visitor cannot post the same text on another page', async () => {
    const visitor = randomUUID();
    await write('project', PROJECT, { visitor });
    expect(await write('thread', THREAD, { visitor, body: ' HELLO ' })).toBe('22023');
  });

  test('a visitor writes at most five comments an hour', async () => {
    const visitor = randomUUID();
    for (const body of ['1', '2', '3', '4', '5'])
      expect(await write('project', PROJECT, { visitor, body })).toHaveProperty('held');
    expect(await write('thread', THREAD, { visitor, body: '6' })).toBe('P0001');
  });

  test('a longer text that several visitors send waits for the owner', async () => {
    const body = 'Visit my shop for the best prices in town';
    expect(await write('project', PROJECT, { body })).toMatchObject({ held: false });
    expect(await write('thread', THREAD, { body })).toMatchObject({ held: true });
    await write('project', PROJECT, { body: 'Nice work!' });
    expect(await write('thread', THREAD, { body: 'Nice work!' })).toMatchObject({ held: false });
  });
});

test('the owner sees the counts of every page with feedback', async () => {
  await react('project', PROJECT, await checkedVisitor(), 1);
  await react('story', ENTRY, await checkedVisitor(), -1);
  await write('story', ENTRY, { isHeld: true });
  await actAsOwner(db);
  const { rows } = await db.query('select * from public.feedback_by_page() order by path');
  expect(rows).toMatchObject([
    {
      kind: 'story',
      title: 'Belt',
      path: '/journey/judo/belt',
      likes: '0',
      dislikes: '1',
      comments: '0',
      waiting: '1',
    },
    { kind: 'project', title: 'Lamp', path: '/projects/lamp', likes: '1', dislikes: '0', comments: '0', waiting: '0' },
  ]);
});
