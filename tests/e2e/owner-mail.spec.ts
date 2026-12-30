import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from './fixtures';
import { credentials, OWNER, SESSION_FILE, serviceClient } from './owner';
import { localSupabase } from './supabase';

const PUBLIC = 'http://127.0.0.1:3111';

test.use({ storageState: SESSION_FILE });

/** Calls the API from the page, with the rights of whoever has it open. */
const call = (page: Page, method: string, path: string, body?: unknown) =>
  page.evaluate(
    async ({ method, path, body }) => {
      const response = await fetch(`/api/${path}`, { method, body: body ? JSON.stringify(body) : undefined });
      return { ...(await response.json()), status: response.status };
    },
    { method, path, body },
  );

test('the owner chooses where notifications go', async ({ page }) => {
  await page.goto('/');
  const before = await call(page, 'GET', 'admin/notifications');
  expect(before).toMatchObject({ status: 200, email: null, weeklySummary: true });
  const choice = { email: 'chosen@example.test', weeklySummary: false, updatedAt: before.updatedAt };
  const saved = await call(page, 'PUT', 'admin/notifications', choice);
  expect(saved).toMatchObject({ status: 200, email: 'chosen@example.test', weeklySummary: false });
  expect(await call(page, 'PUT', 'admin/notifications', choice)).toMatchObject({ status: 409, code: 'conflict' });
  const wrong = { ...choice, email: 'chosen', updatedAt: saved.updatedAt };
  expect(await call(page, 'PUT', 'admin/notifications', wrong)).toMatchObject({ status: 400, field: 'email' });
  const reset = { email: '', weeklySummary: true, updatedAt: saved.updatedAt };
  expect(await call(page, 'PUT', 'admin/notifications', reset)).toMatchObject({ status: 200, email: null });
});

test('the owner sees the sign-in of this browser', async ({ page }) => {
  await page.goto('/');
  await expect
    .poll(async () => (await call(page, 'GET', 'admin/sign-ins')).signIns)
    .toContainEqual(expect.objectContaining({ hasCode: true, browser: 'Chrome on Windows' }));
});

test('a sign-in without the website is recorded, also when it lasts only a moment', async () => {
  const { url, publishableKey } = localSupabase();
  const direct = createClient(url, publishableKey, { auth: { persistSession: false } });
  const { data } = await direct.auth.signInWithPassword({ email: OWNER.email, password: credentials().password });
  const { data: token } = await direct.auth.getClaims(data.session?.access_token);
  await direct.auth.signOut({ scope: 'local' });
  const found = await serviceClient()
    .from('admin_sign_ins')
    .select('has_code')
    .eq('session_id', token!.claims.session_id);
  expect(found.data).toEqual([{ has_code: false }]);
});

test('the owner writes, changes and deletes a letter', async ({ page }) => {
  await page.goto('/');
  const address = `admin/newsletter/letters/${randomUUID()}`;
  const written = await call(page, 'PUT', address, { subject: 'Hello', body: 'First', updatedAt: null });
  expect(written).toMatchObject({ status: 200, subject: 'Hello', isNews: false });
  const change = { subject: 'Hello', body: 'Second', updatedAt: written.updatedAt };
  expect(await call(page, 'PUT', address, change)).toMatchObject({ status: 200, body: 'Second' });
  expect((await call(page, 'PUT', address, change)).status).toBe(409);
  expect(await call(page, 'PUT', address, { ...change, subject: ' ' })).toMatchObject({
    status: 400,
    field: 'subject',
  });
  expect((await call(page, 'GET', 'admin/newsletter')).letters).toContainEqual(
    expect.objectContaining({ body: 'Second', status: 'draft' }),
  );
  expect((await call(page, 'DELETE', address)).status).toBe(200);
});

test('the owner chooses how often news goes out', async ({ page }) => {
  await page.goto('/');
  const { settings } = await call(page, 'GET', 'admin/newsletter');
  expect(settings.frequency).toBe('weekly');
  const daily = await call(page, 'PUT', 'admin/newsletter', { ...settings, frequency: 'daily' });
  expect(daily).toMatchObject({ status: 200, frequency: 'daily' });
  expect((await call(page, 'PUT', 'admin/newsletter', { ...daily, frequency: 'hourly' })).status).toBe(400);
  expect((await call(page, 'PUT', 'admin/newsletter', { ...daily, frequency: 'weekly' })).status).toBe(200);
});

test('a reader confirms with the link and leaves with it', async ({ browser }) => {
  const db = serviceClient();
  const email = `reader-${randomUUID()}@example.test`;
  const { data: token } = await db.rpc('request_subscription', { p_email: email, p_daily_limit: 1000 });
  const confirmed = async () =>
    (await db.from('newsletter_subscribers').select('confirmed_at').eq('email', email)).data?.map((row) =>
      Boolean(row.confirmed_at),
    );
  const reader = await (await browser.newContext({ storageState: undefined })).newPage();
  await reader.goto(PUBLIC);
  expect((await call(reader, 'POST', 'newsletter/confirm', { token: randomUUID() })).status).toBe(404);
  expect(await confirmed()).toEqual([false]);
  expect((await call(reader, 'POST', 'newsletter/confirm', { token })).status).toBe(200);
  expect(await confirmed()).toEqual([true]);
  expect((await call(reader, 'POST', `newsletter/leave?token=${token}`)).status).toBe(200);
  expect(await confirmed()).toEqual([]);
});
