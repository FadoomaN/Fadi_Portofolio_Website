import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { ADMIN_ID, OTHER_USER, actAs, actAsOwner, connect, createAdmin } from './support';

const SESSION = randomUUID();

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await createAdmin(db);
});
afterEach(() => db.query('rollback'));

async function asServer(sql: string, values: unknown[] = []) {
  await actAs(db, { role: 'service_role' });
  await db.query(sql, values);
  await actAsOwner(db);
}

const record = (hasCode: boolean, address: string) =>
  asServer("select public.record_sign_in($1, $2, $3, 'Browser')", [SESSION, hasCode, address]);
const find = () => asServer('select public.find_sign_ins()');
const addSession = (userId: string, aal: string) =>
  db.query(
    "insert into auth.sessions (id, user_id, created_at, aal, user_agent, ip) values ($1, $2, now(), $3, 'Script', '192.0.2.9')",
    [SESSION, userId, aal],
  );
const signIns = async () =>
  (await db.query('select has_code, address, browser, mailed_at is not null as told from public.admin_sign_ins')).rows;

test('a sign-in is one row, from the password to the code', async () => {
  await record(false, '192.0.2.1');
  expect(await signIns()).toEqual([{ has_code: false, address: '192.0.2.1', browser: 'Browser', told: false }]);

  // The owner was warned because the code took long. The sign-in itself still needs a mail.
  await db.query('update public.admin_sign_ins set mailed_at = now()');
  await record(true, '192.0.2.2');
  expect(await signIns()).toEqual([{ has_code: true, address: '192.0.2.2', browser: 'Browser', told: false }]);
});

test('opening the admin again is not a new sign-in', async () => {
  await record(true, '192.0.2.1');
  await db.query('update public.admin_sign_ins set mailed_at = now()');
  await record(true, '192.0.2.3');
  await record(false, '192.0.2.4');
  expect(await signIns()).toEqual([{ has_code: true, address: '192.0.2.1', browser: 'Browser', told: true }]);
});

test('finds a session that did not go through the website', async () => {
  await addSession(ADMIN_ID, 'aal2');
  await find();
  expect(await signIns()).toEqual([{ has_code: true, address: '192.0.2.9', browser: 'Script', told: false }]);
});

test('keeps the address that the website saw', async () => {
  await record(false, '192.0.2.1');
  await addSession(ADMIN_ID, 'aal2');
  await find();
  expect(await signIns()).toEqual([{ has_code: true, address: '192.0.2.1', browser: 'Browser', told: false }]);
});

test('leaves out accounts that are not the owner', async () => {
  await db.query('insert into auth.users (id) values ($1)', [OTHER_USER.userId]);
  await addSession(OTHER_USER.userId!, 'aal2');
  await find();
  expect(await signIns()).toEqual([]);
});

test('forgets a sign-in after 90 days, unless it is still in use', async () => {
  await record(true, '192.0.2.1');
  await db.query("update public.admin_sign_ins set signed_in_at = now() - interval '91 days'");
  await db.query('savepoint before_cleaning');
  await find();
  expect(await signIns()).toEqual([]);

  await db.query('rollback to savepoint before_cleaning');
  await addSession(ADMIN_ID, 'aal2');
  await find();
  expect(await signIns()).toHaveLength(1);
});
