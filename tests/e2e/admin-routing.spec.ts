import { expect, test, type Page } from '@playwright/test';
import { SESSION_FILE, workspace } from './owner';

test.use({ storageState: SESSION_FILE });

const windowTitle = (page: Page) => page.locator('.admin-window-bar');

test('every section opens from its own address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const [path, title] of [
    ['/', 'Overview'], ['/news', 'Post News'], ['/profile', 'Profile'], ['/about', 'About'], ['/threads', 'Threads'],
    ['/threads/projects', 'Threads'], ['/career', 'Career'], ['/contact', 'Contact'], ['/security', 'Security'],
  ]) {
    expect((await page.goto(path))?.status(), path).toBe(200);
    await expect(windowTitle(page), path).toContainText(title, { ignoreCase: true });
  }
  expect(errors).toEqual([]);
});

test('the internal admin path leads to the overview', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/:3111\/$/);
  await expect(workspace(page)).toBeVisible();
});

test('Back asks before unsaved changes are lost', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Post News window' }).click();
  await expect(page).toHaveURL(/\/news$/);
  await page.getByRole('button', { name: '+ New post' }).click();
  await page.getByLabel('Title').fill('Unsaved title');

  let questions = 0;
  page.once('dialog', async (dialog) => { questions += 1; await dialog.dismiss(); });
  await page.evaluate(() => history.back());
  await expect.poll(() => questions).toBe(1);
  await expect(page).toHaveURL(/\/news$/);
  await expect(page.getByLabel('Title')).toHaveValue('Unsaved title');

  page.once('dialog', (dialog) => dialog.accept());
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/:3111\/$/);
  await expect(windowTitle(page)).toContainText('Overview', { ignoreCase: true });
});

test('an expired session is renewed and stays signed in', async ({ page, context }) => {
  await page.goto('/');
  const session = (await context.cookies()).filter(({ name }) => /^sb-.*-auth-token/.test(name))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  const stored = session.map(({ value }) => value).join('');
  const data = JSON.parse(Buffer.from(stored.replace(/^base64-/, ''), 'base64url').toString());
  const expired = `base64-${Buffer.from(JSON.stringify({ ...data, expires_at: 1 })).toString('base64url')}`;
  const size = Math.ceil(expired.length / session.length);
  await context.addCookies(session.map((cookie, index) => ({
    ...cookie, value: expired.slice(index * size, (index + 1) * size),
  })));

  await page.goto('/profile');
  await expect(workspace(page)).toBeVisible();
  const renewed = (await context.cookies()).filter(({ name }) => /^sb-.*-auth-token/.test(name)).map(({ value }) => value).join('');
  expect(renewed).not.toBe(expired);
  await page.goto('/career');
  await expect(workspace(page)).toBeVisible();
});
