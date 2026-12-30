import { expect, test, type Page } from './fixtures';
import { enterCode, enterPassword, signIn, workspace } from './owner';

const adminPages = [
  '/',
  '/comments',
  '/comments/rules',
  '/notes',
  '/views',
  '/status',
  '/status/activity',
  '/status/restore',
  '/home',
  '/website',
  '/logo',
  '/notifications',
  '/newsletter',
  '/texts',
  '/texts/menu',
  '/projects',
  '/profile',
  '/content',
  '/media',
  '/preview/news/x',
  '/edit?page=/projects',
  '/threads',
  '/career',
  '/contact',
  '/messages',
  '/security',
];
const adminReads = [
  '/api/admin/activity',
  '/api/admin/blocks',
  '/api/admin/comment-rules',
  '/api/admin/contact-messages',
  '/api/admin/items?kind=project',
  '/api/admin/media',
  '/api/admin/newsletter',
  '/api/admin/notifications',
  '/api/admin/page-views',
  '/api/admin/polls',
  '/api/admin/polls/answers',
  '/api/admin/sign-ins',
];
const adminPosts = [
  'categories',
  'experiences',
  'footer',
  'items/project/x/publish',
  'media',
  'newsletter/letters/x/send',
  'newsletter/letters/x/test',
  'notifications/test',
  'threads',
];
const adminPuts = [
  'about',
  'blocks/x',
  'comment-rules',
  'contact-details',
  'newsletter',
  'newsletter/letters/x',
  'notes/x',
  'notifications',
  'polls/x',
  'profile',
  'settings/home',
  'settings/menu',
  'settings/pages',
  'settings/site',
  'templates/x',
];

/**
 * Sends the request from inside the page. Playwright's own request client ignores the
 * browser's host mapping and would contact the real admin address instead.
 */
const apiStatus = (page: Page, path: string, method: 'GET' | 'POST' | 'PUT') =>
  page.evaluate(
    async ([url, verb]) => (await fetch(url, { method: verb, body: verb === 'GET' ? undefined : '{}' })).status,
    [path, method],
  );

async function expectApiRefusal(page: Page, status: number) {
  for (const path of adminReads) expect(await apiStatus(page, path, 'GET'), `GET ${path}`).toBe(status);
  for (const name of adminPosts)
    expect(await apiStatus(page, `/api/admin/${name}`, 'POST'), `POST ${name}`).toBe(status);
  for (const name of adminPuts) expect(await apiStatus(page, `/api/admin/${name}`, 'PUT'), `PUT ${name}`).toBe(status);
}

test('a visitor is sent to sign in from every admin page', async ({ page }) => {
  for (const path of adminPages) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/login$/);
  }
});

test('a visitor cannot use the admin API', async ({ page }) => {
  await page.goto('/login');
  await expectApiRefusal(page, 401);
});

test('a wrong password is refused without saying what was wrong', async ({ page }) => {
  await enterPassword(page, 'not-the-password');
  await expect(page.getByRole('alert').filter({ hasText: 'Incorrect username or password.' })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('a password alone does not open the workspace or its API', async ({ page }) => {
  await enterPassword(page);
  await expect(page).toHaveURL(/\/authenticator$/);
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/authenticator$/);
  await expectApiRefusal(page, 403);
  await enterCode(page, '000000');
  await expect(page.getByRole('alert').filter({ hasText: 'not accepted' })).toBeVisible();
  await expect(workspace(page)).toHaveCount(0);
});

test('signing out ends the session', async ({ page }) => {
  await signIn(page);
  await page.goto('/security');
  await page.getByRole('button', { name: 'Sign out this device' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
});
