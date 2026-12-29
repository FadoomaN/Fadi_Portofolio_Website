import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { ADMIN, ADMIN_WITHOUT_MFA, VISITOR, actAs, connect, createAdmin, errorCode } from './support';

const settings = { email: 'owner@example.test', phone: '+46700000000', github: 'https://github.com/example' };

let client: pg.Client;
beforeAll(async () => {
  client = await connect();
});
afterAll(() => client.end());
beforeEach(async () => {
  await client.query('begin');
  await createAdmin(client);
  await actAs(client, ADMIN);
});
afterEach(() => client.query('rollback'));

/** Saves the settings the way the admin panel does. */
const save = (showEmail: boolean, showPhone: boolean) =>
  client.query(
    `
  insert into public_contact_settings (id, email, phone_number, github_url, show_email, show_phone)
  values (1, $1, $2, $3, $4, $5)
  on conflict (id) do update set email = excluded.email, phone_number = excluded.phone_number,
    github_url = excluded.github_url, show_email = excluded.show_email, show_phone = excluded.show_phone
  returning id`,
    [settings.email, settings.phone, settings.github, showEmail, showPhone],
  );

test.each([
  [false, false, null, null],
  [true, false, settings.email, null],
  [false, true, null, settings.phone],
  [true, true, settings.email, settings.phone],
])('visitors get what is switched on (email %s, phone %s)', async (showEmail, showPhone, email, phone) => {
  await save(showEmail, showPhone);
  await actAs(client, VISITOR);
  const { rows } = await client.query('select * from public.get_public_contact()');
  expect(rows).toEqual([{ email, phone_number: phone, github_url: settings.github, linkedin_url: null, cv_url: null }]);
});

test('only a verified admin reads the settings table', async () => {
  await save(false, false);
  expect((await client.query('select email from public_contact_settings')).rows).toEqual([{ email: settings.email }]);
  await actAs(client, ADMIN_WITHOUT_MFA);
  expect((await client.query('select email from public_contact_settings')).rows).toEqual([]);
  await actAs(client, VISITOR);
  expect(await errorCode(client, 'select email from public_contact_settings')).toBe('42501');
});
