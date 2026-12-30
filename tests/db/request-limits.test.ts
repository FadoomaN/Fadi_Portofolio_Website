import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { connect } from './support';

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
beforeEach(async () => {
  await db.query('rollback');
  await db.query('begin');
});
afterAll(async () => {
  await db?.query('rollback');
  await db?.end();
});

const reserve = async (action: string, client: string) => {
  const { rows } = await db.query<{ allowed: boolean }>(
    'select public.reserve_request($1, repeat($2, 64), 2, 60) as allowed',
    [action, client],
  );
  return rows[0].allowed;
};

it('allows requests up to the limit, for each address and action', async () => {
  expect([await reserve('a', '1'), await reserve('a', '1'), await reserve('a', '1')]).toEqual([true, true, false]);
  expect(await reserve('a', '2')).toBe(true);
  expect(await reserve('b', '1')).toBe(true);
});

it('starts again when the period has passed, and refused requests do not extend it', async () => {
  for (let count = 0; count < 4; count += 1) await reserve('a', '1');
  const { rows } = await db.query(
    "select window_ends_at <= now() + interval '60 seconds' as fixed from public.request_limits where action = 'a'",
  );
  expect(rows).toEqual([{ fixed: true }]);
  await db.query("update public.request_limits set window_ends_at = now() - interval '1 second'");
  expect(await reserve('a', '1')).toBe(true);
});
