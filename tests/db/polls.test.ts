import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { ADMIN, VISITOR, actAs, actAsOwner, connect, createAdmin, errorCode } from './support';

const POLL = randomUUID();
const QUESTION = randomUUID();
const PROJECT = randomUUID();
const TEA = randomUUID();
const COFFEE = randomUUID();
const CHOICES = JSON.stringify([
  { id: TEA, label: 'Tea' },
  { id: COFFEE, label: 'Coffee' },
]);
const SAVE = 'select public.save_poll_answer($1, $2, $3, $4, $5) as answer';

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await createAdmin(db);
  await db.query(
    "insert into public.threads (id, title, slug, destination, status) values ($1, 'Lamp', 'lamp', 'projects', 'published')",
    [PROJECT],
  );
  await db.query(
    `insert into public.polls (id, kind, question, choices, status, on_home, thread_id) values
      ($1, 'choice', 'Tea or coffee?', $2, 'published', true, null),
      ($3, 'question', 'What next?', '[]', 'published', false, $4)`,
    [POLL, CHOICES, QUESTION, PROJECT],
  );
  await actAs(db, { role: 'service_role' });
});
afterEach(() => db.query('rollback'));

async function checkedVisitor() {
  const visitor = randomUUID();
  await db.query('select public.remember_checked_visitor($1)', [visitor]);
  return visitor;
}

const vote = async (visitor: string, choice: string) =>
  (await db.query(SAVE, [POLL, visitor, choice, null, null])).rows[0].answer;
const write = async (visitor: string, body: string) =>
  (await db.query(SAVE, [QUESTION, visitor, null, 'Reader', body])).rows[0].answer;
const read = async (poll: string, visitor: string | null = null) =>
  (await db.query('select public.read_poll($1, $2) as poll', [poll, visitor])).rows[0].poll;
const asOwner = async (sql: string, values: unknown[] = []) => {
  await actAsOwner(db);
  await db.query(sql, values);
  await actAs(db, { role: 'service_role' });
};
const votes = (poll: { choices: { votes: number | null }[] }) => poll.choices.map((choice) => choice.votes);

describe('a poll', () => {
  test('shows its votes only to those who have answered', async () => {
    const visitor = await checkedVisitor();
    expect(votes(await read(POLL, visitor))).toEqual([null, null]);
    const answered = await vote(visitor, COFFEE);
    expect(answered).toMatchObject({ hasAnswered: true, ownChoice: COFFEE, total: 1 });
    expect(votes(answered)).toEqual([0, 1]);
    expect(await read(POLL)).toMatchObject({ hasAnswered: false, ownChoice: null, total: 1 });
    expect(votes(await read(POLL))).toEqual([null, null]);
  });

  test('takes one answer from each visitor, and the first one counts', async () => {
    const visitor = await checkedVisitor();
    await vote(visitor, TEA);
    expect(await vote(visitor, COFFEE)).toMatchObject({ ownChoice: TEA, total: 1 });
  });

  test('shows the result to everybody once it has ended, and takes no more answers', async () => {
    await vote(await checkedVisitor(), TEA);
    await asOwner("update public.polls set ends_at = now() - interval '1 minute'");
    expect(await read(POLL)).toMatchObject({ isOpen: false });
    expect(votes(await read(POLL))).toEqual([1, 0]);
    expect(await errorCode(db, SAVE, [POLL, await checkedVisitor(), TEA, null, null])).toBe('22023');
  });

  test('refuses a choice it does not have, a text, and a visitor who has not passed the check', async () => {
    const visitor = await checkedVisitor();
    expect(await errorCode(db, SAVE, [POLL, visitor, randomUUID(), null, null])).toBe('23514');
    expect(await errorCode(db, SAVE, [POLL, visitor, null, 'Reader', 'Water'])).toBe('23514');
    expect(await errorCode(db, SAVE, [POLL, randomUUID(), TEA, null, null])).toBe('HC001');
  });

  test('is private as a draft', async () => {
    const visitor = await checkedVisitor();
    await asOwner("update public.polls set status = 'draft'");
    expect(await errorCode(db, 'select public.read_poll($1)', [POLL])).toBe('P0002');
    expect(await errorCode(db, SAVE, [POLL, visitor, TEA, null, null])).toBe('P0002');
    expect((await db.query('select public.placed_polls() as polls')).rows).toEqual([{ polls: [] }]);
  });
});

describe('an open question', () => {
  test('shows an answer once the owner lets it through', async () => {
    const visitor = await checkedVisitor();
    expect(await write(visitor, ' A robot ')).toMatchObject({ hasAnswered: true, total: 0, answers: [] });
    await actAs(db, ADMIN);
    await db.query("update public.poll_answers set status = 'published' where poll_id = $1", [QUESTION]);
    await actAs(db, VISITOR);
    const poll = await read(QUESTION);
    expect(poll).toMatchObject({ total: 1, answers: [{ author: 'Reader', body: 'A robot' }] });
    expect(JSON.stringify(poll)).not.toContain('visitor');
  });

  test('refuses a vote', async () => {
    expect(await errorCode(db, SAVE, [QUESTION, await checkedVisitor(), TEA, null, null])).toBe('23514');
  });
});

test('each place lists its own polls', async () => {
  await actAs(db, VISITOR);
  const placed = async (thread: string | null) =>
    (await db.query('select public.placed_polls($1) as polls', [thread])).rows[0].polls.map(
      ({ id }: { id: string }) => id,
    );
  expect(await placed(null)).toEqual([POLL]);
  expect(await placed(PROJECT)).toEqual([QUESTION]);

  await asOwner("update public.threads set status = 'draft' where id = $1", [PROJECT]);
  expect(await placed(PROJECT)).toEqual([]);
});

describe('the owner', () => {
  const save = 'update public.polls set choices = $2 where id = $1';

  test('changes the text of a choice, but cannot remove one with votes', async () => {
    await vote(await checkedVisitor(), TEA);
    await actAs(db, ADMIN);
    const green = { id: TEA, label: 'Green tea' };
    const water = { id: randomUUID(), label: 'Water' };
    await db.query(save, [POLL, JSON.stringify([green, water])]);
    expect(await errorCode(db, save, [POLL, JSON.stringify([water, { id: COFFEE, label: 'Coffee' }])])).toBe('23503');
  });

  test('counts the answers, and never reads who gave them', async () => {
    await vote(await checkedVisitor(), TEA);
    await write(await checkedVisitor(), 'A robot');
    await actAs(db, ADMIN);
    const { rows } = await db.query('select choice, status, answers from public.poll_counts() order by status');
    expect(rows).toEqual([
      { choice: null, status: 'pending', answers: '1' },
      { choice: TEA, status: 'published', answers: '1' },
    ]);
    expect(await errorCode(db, 'select visitor_hash from public.poll_answers')).toBe('42501');
  });

  test('finds the articles that show a poll', async () => {
    const document = { type: 'doc', content: [{ type: 'poll', attrs: { id: POLL } }] };
    await asOwner('update public.threads set document = $2 where id = $1', [PROJECT, document]);
    await actAs(db, ADMIN);
    const { rows } = await db.query("select * from public.article_usage('poll')");
    expect(rows).toEqual([{ node_id: POLL, kind: 'project', item_id: PROJECT, title: 'Lamp', state: 'public' }]);
  });

  test('hears of the answers in the weekly summary', async () => {
    await vote(await checkedVisitor(), TEA);
    await write(await checkedVisitor(), 'A robot');
    await asOwner("update public.poll_answers set created_at = now() - interval '10 days'");
    await asOwner("update public.owner_notifications set summarized_until = now() - interval '20 days'");
    const { rows } = await db.query('select public.weekly_summary_due() as summary');
    expect(rows[0].summary).toMatchObject({
      pages: [],
      polls: [
        { question: 'Tea or coffee?', answers: 1, waiting: 0 },
        { question: 'What next?', answers: 1, waiting: 1 },
      ],
    });
    await asOwner('update public.owner_notifications set weekly_summary = false');
    expect((await db.query('select public.weekly_summary_due() as summary')).rows).toEqual([{ summary: null }]);
  });
});
