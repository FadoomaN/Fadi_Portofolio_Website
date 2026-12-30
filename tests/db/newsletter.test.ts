import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { ADMIN, ADMIN_WITHOUT_MFA, actAs, actAsOwner, affected, connect, createAdmin, errorCode } from './support';

const LETTER = randomUUID();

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
  const { rows } = await db.query(sql, values);
  await actAsOwner(db);
  return rows;
}

const subscribe = async (email: string, limit = 100) =>
  (await asServer('select public.request_subscription($1, $2) as token', [email, limit]))[0].token as string | null;
const addReader = (email: string) =>
  db.query('insert into public.newsletter_subscribers (email, confirmed_at) values ($1, now())', [email]);
const nextReaders = async (limit = 100) =>
  (await asServer('select * from public.next_deliveries($1)', [limit])).map(({ email }) => email).sort();
const letters = async () =>
  (await db.query('select subject, status, recipients, sent, refused from public.newsletters')).rows;

async function writeLetter() {
  await actAs(db, ADMIN);
  const { rows } = await db.query(
    "insert into public.newsletters (id, subject, body) values ($1, 'Hello', 'Hello') returning updated_at::text",
    [LETTER],
  );
  await actAsOwner(db);
  return rows[0].updated_at as string;
}

async function sendLetter(updatedAt: string) {
  await actAs(db, ADMIN);
  const { rows } = await db.query('select public.send_newsletter($1, $2) as started', [LETTER, updatedAt]);
  await actAsOwner(db);
  return rows[0].started;
}

test('asks a person once, and again when the first mail may be lost', async () => {
  const token = await subscribe('Reader@example.test');
  expect(token).toBeTruthy();
  expect(await subscribe('reader@example.test')).toBeNull();
  await db.query("update public.newsletter_subscribers set asked_at = now() - interval '25 hours'");
  expect(await subscribe('reader@example.test')).toBe(token);
  await db.query(
    "update public.newsletter_subscribers set confirmed_at = now(), asked_at = now() - interval '25 hours'",
  );
  expect(await subscribe('reader@example.test')).toBeNull();
});

test('forgets an address that was not confirmed in a week, and only that', async () => {
  await subscribe('waiting@example.test');
  await addReader('reader@example.test');
  await db.query("update public.newsletter_subscribers set asked_at = now() - interval '7 days'");
  await subscribe('new@example.test');
  await asServer('select public.forget_unconfirmed()');
  const { rows } = await db.query('select email from public.newsletter_subscribers order by email');
  expect(rows).toEqual([{ email: 'new@example.test' }, { email: 'reader@example.test' }]);
});

test('sends only so many confirmations a day, however often one address asks', async () => {
  await addReader('reader@example.test');
  const asking = async () => {
    await db.query("update public.newsletter_subscribers set asked_at = now() - interval '25 hours'");
    return subscribe('a@example.test', 2);
  };
  expect([Boolean(await asking()), Boolean(await asking())]).toEqual([true, true]);
  await db.query("update public.newsletter_subscribers set asked_at = now() - interval '25 hours'");
  await actAs(db, { role: 'service_role' });
  // Everyone gets the same answer, so it does not tell who subscribes.
  for (const email of ['a@example.test', 'new@example.test', 'reader@example.test'])
    expect(await errorCode(db, 'select public.request_subscription($1, 2)', [email])).toBe('P0001');
});

test('a letter goes to everyone who has confirmed, and to nobody who left', async () => {
  await addReader('a@example.test');
  await addReader('b@example.test');
  await subscribe('waiting@example.test');
  expect(await sendLetter(await writeLetter())).toBe(true);
  await addReader('later@example.test');
  expect(await nextReaders()).toEqual(['a@example.test', 'b@example.test']);
  await db.query("delete from public.newsletter_subscribers where email = 'b@example.test'");
  expect(await nextReaders()).toEqual(['a@example.test']);
});

test('sends a part each day and is done when everyone was reached', async () => {
  for (const name of ['a', 'b', 'c']) await addReader(`${name}@example.test`);
  await sendLetter(await writeLetter());
  const [first, second] = await asServer('select * from public.next_deliveries(2)');
  for (const { subscriber_id, refused } of [
    { ...first, refused: false },
    { ...second, refused: true },
  ])
    await asServer('select public.finish_delivery($1, $2, $3)', [LETTER, subscriber_id, refused]);
  await asServer('select public.finish_newsletters()');
  expect(await nextReaders(2)).toEqual([]);
  expect(await letters()).toEqual([{ subject: 'Hello', status: 'sending', recipients: 3, sent: 1, refused: 1 }]);

  await db.query(
    "update public.newsletter_deliveries set handled_at = now() - interval '1 day' where handled_at is not null",
  );
  const [last] = await asServer('select * from public.next_deliveries(2)');
  await asServer('select public.finish_delivery($1, $2, false)', [LETTER, last.subscriber_id]);
  await asServer('select public.finish_newsletters()');
  expect(await letters()).toEqual([{ subject: 'Hello', status: 'sent', recipients: 3, sent: 2, refused: 1 }]);
});

test('sends only what the owner last saw, once, and never changes it afterwards', async () => {
  await addReader('a@example.test');
  const updatedAt = await writeLetter();
  expect(await sendLetter('2020-01-01')).toBe(false);
  expect(await sendLetter(updatedAt)).toBe(true);
  expect(await sendLetter(updatedAt)).toBe(false);
  await actAs(db, ADMIN);
  expect(await affected(db, "update public.newsletters set subject = 'Changed'")).toBe(0);
  expect(await affected(db, 'delete from public.newsletters')).toBe(0);
  await actAs(db, ADMIN_WITHOUT_MFA);
  expect(await errorCode(db, 'select public.send_newsletter($1, $2)', [LETTER, updatedAt])).toBe('42501');
});

test('the owner cannot read the links of the readers or mark a letter as sent', async () => {
  await addReader('a@example.test');
  await actAs(db, ADMIN);
  expect(await affected(db, 'select email from public.newsletter_subscribers')).toBe(1);
  expect(await errorCode(db, 'select token from public.newsletter_subscribers')).toBe('42501');
  expect(await errorCode(db, "update public.newsletters set status = 'sent'")).toBe('42501');
});

test('news goes out once for each period', async () => {
  await addReader('a@example.test');
  const due = async () => (await asServer('select public.news_due() as due'))[0].due;
  expect(await due()).toBeNull();
  await db.query("update public.newsletter_settings set news_until = now() - interval '20 days'");
  const { until } = await due();
  const send = () => asServer("select public.send_news($1, 'News', 'News')", [until]);
  await send();
  await send();
  expect(await letters()).toEqual([{ subject: 'News', status: 'sending', recipients: 1, sent: 0, refused: 0 }]);
  expect(await due()).toBeNull();
});

test('a period without news or readers writes no letter', async () => {
  await db.query("update public.newsletter_settings set news_until = now() - interval '20 days'");
  await asServer("select public.send_news(now() - interval '10 days', 'News', 'News')");
  await addReader('a@example.test');
  await asServer("select public.send_news(now() - interval '9 days', null, null)");
  expect(await letters()).toEqual([]);
});

test('news that was turned off starts from the day it is turned on', async () => {
  await db.query("update public.newsletter_settings set news_until = now() - interval '90 days', frequency = 'off'");
  expect((await asServer('select public.news_due() as due'))[0].due).toBeNull();
  await actAs(db, ADMIN);
  await db.query("update public.newsletter_settings set frequency = 'daily'");
  expect((await asServer('select public.news_due() as due'))[0].due).toBeNull();
});
