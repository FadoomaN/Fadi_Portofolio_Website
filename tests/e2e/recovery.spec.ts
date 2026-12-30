import { randomInt } from 'node:crypto';
import { createServerClient } from '@supabase/ssr';
import { expect, test, type Page } from './fixtures';
import { OWNER, SESSION_FILE, createOwner, enterCode, enterPassword, signIn, workspace } from './owner';
import { localSupabase } from './supabase';

const MAIL = 'http://127.0.0.1:54324/api/v1';
const NEW_PASSWORD = 'a-new-password-for-tests';

// Each test comes from its own address, so counted attempts of one do not affect another.
test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'X-Real-IP': `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}` });
});
// These tests replace the owner, so the session that other tests start from is renewed.
test.afterAll(async ({ browser }) => {
  await createOwner();
  const page = await browser.newPage();
  await signIn(page);
  await page.context().storageState({ path: SESSION_FILE });
  await page.close();
});

async function requestReset(page: Page, username = OWNER.username) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByRole('button', { name: /reset|forgot|recover/i }).click();
}

async function resetLink(page: Page) {
  await fetch(`${MAIL}/messages`, { method: 'DELETE' });
  await requestReset(page);
  await expect(page.getByText('a reset link has been sent')).toBeVisible();
  const { messages } = (await (await fetch(`${MAIL}/messages`)).json()) as { messages: { ID: string }[] };
  const { Text } = (await (await fetch(`${MAIL}/message/${messages[0].ID}`)).json()) as { Text: string };
  return Text.match(/https?:\/\/\S+verify\?[^\s)]+/)![0];
}

const passwordForm = (page: Page) => page.getByLabel('New password', { exact: true });

test('the owner resets a forgotten password with the mail and the authenticator', async ({ page }) => {
  await createOwner();
  await page.goto(await resetLink(page));
  await expect(page).toHaveURL(/\/authenticator\?next=\/reset-password$/);

  await page.goto('/reset-password');
  await expect(passwordForm(page)).toHaveCount(0);
  await enterCode(page);
  await expect(page).toHaveURL(/\/reset-password$/);

  await passwordForm(page).fill(NEW_PASSWORD);
  await page.getByLabel(/confirm|repeat/i).fill(NEW_PASSWORD);
  await page.getByRole('button', { name: /password/i }).click();
  await expect(page.getByText('Password updated.')).toBeVisible();

  await enterPassword(page);
  await expect(page.getByRole('alert').filter({ hasText: 'Incorrect' })).toBeVisible();
  await enterPassword(page, NEW_PASSWORD);
  await expect(page).toHaveURL(/\/authenticator$/);
  await enterCode(page);
  await expect(workspace(page)).toBeVisible();
});

test('the session from a reset link cannot change the password without the authenticator', async ({ page }) => {
  await createOwner();
  await page.goto(await resetLink(page));
  await expect(page).toHaveURL(/\/authenticator/);
  const { url, publishableKey } = localSupabase();
  const cookies = await page.context().cookies();
  const session = createServerClient(url, publishableKey, { cookies: { getAll: () => cookies, setAll: () => {} } });

  const {
    data: { user },
  } = await session.auth.getUser();
  expect(user?.email).toBe(OWNER.email);
  const { error } = await session.auth.updateUser({ password: NEW_PASSWORD });
  expect(error?.code).toBe('insufficient_aal');
});

test('a reset link does not work in another browser', async ({ page, browser }) => {
  await createOwner();
  const link = await resetLink(page);
  const other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await expect(other.getByText('was opened in another browser')).toBeVisible();
});

test('recovery answers the same for a wrong username, and three times an hour', async ({ page }) => {
  const answer = async (username: string) => {
    const [response] = await Promise.all([page.waitForResponse(/api\/auth\/recover/), requestReset(page, username)]);
    const cookies = (await response.allHeaders())['set-cookie'] ?? '';
    return {
      status: response.status(),
      cookies: cookies
        .split('\n')
        .map((line) => line.split('=')[0].replace(/-flow-.+/, '-flow-(id)'))
        .sort(),
    };
  };
  const wrong = await answer('someone-else');
  expect(wrong.status).toBe(200);
  expect(wrong.cookies.length).toBeGreaterThan(0);
  await page.context().clearCookies();
  expect(await answer(OWNER.username)).toEqual(wrong);
  await page.context().clearCookies();
  // Supabase refuses a second mail this soon. That must not show either.
  expect(await answer(OWNER.username)).toEqual(wrong);
  expect((await answer(OWNER.username)).status).toBe(429);
  await expect(page.getByText('Too many reset requests.')).toBeVisible();
});

test('sign-in stops after ten attempts from one address', async ({ page }) => {
  await page.goto('/login');
  const attempt = () =>
    page.evaluate(
      async () =>
        (
          await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'x', password: 'x' }),
          })
        ).status,
    );
  const statuses = await Promise.all(Array.from({ length: 11 }, attempt));
  expect(statuses.sort()).toEqual([...Array(10).fill(401), 429]);
  await enterPassword(page);
  await expect(page.getByText('Too many attempts.')).toBeVisible();
});
