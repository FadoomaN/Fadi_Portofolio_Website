import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { connect } from './support';

const POLL = randomUUID();
const VOTER = randomUUID();
const TEA = { id: randomUUID(), label: 'Tea' };
const COFFEE = { id: randomUUID(), label: 'Coffee' };
const WATER = { id: randomUUID(), label: 'Water' };

// Two connections see only what the other has committed, so these rows are stored and then removed.
let visitor: pg.Client;
let owner: pg.Client;
beforeEach(async () => {
  visitor = await connect();
  owner = await connect();
  await owner.query(
    "insert into public.polls (id, kind, question, choices, status) values ($1, 'choice', 'What to drink?', $2, 'published')",
    [POLL, JSON.stringify([TEA, COFFEE, WATER])],
  );
  await owner.query('select public.remember_checked_visitor($1)', [VOTER]);
});
afterEach(async () => {
  await visitor.query('rollback');
  await owner.query('rollback');
  await owner.query('delete from public.polls where id = $1', [POLL]);
  await owner.query('delete from public.admin_activity where item_id = $1', [POLL]);
  await owner.query('delete from public.checked_visitors where visitor_hash = md5($1)', [VOTER]);
  await visitor.end();
  await owner.end();
});

const voteForWater = () =>
  visitor.query('select public.save_poll_answer($1, $2, $3, null, null)', [POLL, VOTER, WATER.id]);
const removeWater = () =>
  owner.query('update public.polls set choices = $2 where id = $1', [POLL, JSON.stringify([TEA, COFFEE])]);

/** Resolves to the SQLSTATE of a query that fails, or to undefined. */
const outcome = (query: Promise<unknown>) =>
  query.then(
    () => undefined,
    (error: pg.DatabaseError) => error.code,
  );

const processOf = async (client: pg.Client) =>
  (await client.query('select pg_backend_pid() as pid')).rows[0].pid as number;

async function waitUntilBlocked(process: number, asker: pg.Client) {
  const blockers = async () =>
    (await asker.query('select cardinality(pg_blocking_pids($1)) as blockers', [process])).rows[0].blockers;
  await expect.poll(blockers).toBe(1);
}

test('a choice stays when a vote for it is being stored', async () => {
  const process = await processOf(owner);
  await visitor.query('begin');
  await voteForWater();
  const removal = outcome(removeWater());
  await waitUntilBlocked(process, visitor);
  await visitor.query('commit');
  expect(await removal).toBe('23503');
});

test('a vote is refused when its choice is being removed', async () => {
  const process = await processOf(visitor);
  await owner.query('begin');
  await removeWater();
  const vote = outcome(voteForWater());
  await waitUntilBlocked(process, owner);
  await owner.query('commit');
  expect(await vote).toBe('23514');
});
