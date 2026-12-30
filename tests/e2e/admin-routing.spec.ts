import { expect, test, type Page } from './fixtures';
import { SESSION_FILE, workspace } from './owner';

test.use({ storageState: SESSION_FILE });

const heading = (page: Page) => page.getByRole('heading', { level: 1 });

test('every section opens from its own address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const [path, title] of [
    ['/', 'Overview'],
    ['/content', 'Content'],
    ['/media', 'Media'],
    ['/comments', 'Comments'],
    ['/notes', 'Private notes'],
    ['/views', 'Page views'],
    ['/status', 'System status'],
    ['/home', 'Home page'],
    ['/website', 'Website'],
    ['/logo', 'Logo'],
    ['/notifications', 'Notifications'],
    ['/newsletter', 'Newsletter'],
    ['/newsletter/readers', 'Readers and news'],
    ['/texts', 'Page texts'],
    ['/projects', 'Projects'],
    ['/profile', 'Profile'],
    ['/about', 'About'],
    ['/threads', 'Journey threads'],
    ['/messages', 'Messages'],
    ['/career', 'Career'],
    ['/contact', 'Contact'],
    ['/security', 'Security'],
  ]) {
    expect((await page.goto(path))?.status(), path).toBe(200);
    await expect(heading(page), path).toHaveText(title);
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
  await page.getByRole('link', { name: 'Contact' }).click();
  await expect(page).toHaveURL(/\/contact$/);
  const email = page.getByLabel('Email', { exact: true });
  await email.fill('unsaved@example.test');

  let questions = 0;
  page.once('dialog', async (dialog) => {
    questions += 1;
    await dialog.dismiss();
  });
  await page.evaluate(() => history.back());
  await expect.poll(() => questions).toBe(1);
  await expect(page).toHaveURL(/\/contact$/);
  await expect(email).toHaveValue('unsaved@example.test');

  page.once('dialog', (dialog) => dialog.accept());
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/:3111\/$/);
  await expect(heading(page)).toHaveText('Overview');
});

test('an expired session is renewed and stays signed in', async ({ page, context }) => {
  await page.goto('/');
  const session = (await context.cookies())
    .filter(({ name }) => /^sb-.*-auth-token/.test(name))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  const stored = session.map(({ value }) => value).join('');
  const data = JSON.parse(Buffer.from(stored.replace(/^base64-/, ''), 'base64url').toString());
  const expired = `base64-${Buffer.from(JSON.stringify({ ...data, expires_at: 1 })).toString('base64url')}`;
  const size = Math.ceil(expired.length / session.length);
  await context.addCookies(
    session.map((cookie, index) => ({
      ...cookie,
      value: expired.slice(index * size, (index + 1) * size),
    })),
  );

  await page.goto('/profile');
  await expect(workspace(page)).toBeVisible();
  const renewed = (await context.cookies())
    .filter(({ name }) => /^sb-.*-auth-token/.test(name))
    .map(({ value }) => value)
    .join('');
  expect(renewed).not.toBe(expired);
  await page.goto('/career');
  await expect(workspace(page)).toBeVisible();
});
