import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const slug = 'e2e-news-post';
const publicUrl = (path: string) => `http://127.0.0.1:3111${path}`;

test.use({ storageState: SESSION_FILE });

test.beforeEach(async () => {
  const { error } = await serviceClient().from('manual_news').delete().eq('slug', slug);
  if (error) throw error;
});

test('a post can be created, edited, reloaded, read by visitors and deleted', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  const save = page.locator('.admin-news-manager button[type=submit]');

  await page.goto('/news');
  await page.getByRole('button', { name: '+ New post' }).click();
  await page.getByLabel('Title').fill('First title');
  await page.getByLabel('URL slug').fill(slug);
  await page.locator('.admin-news-manager textarea').fill('First body.');
  await save.click();
  await expect.poll(async () => (await visitor.goto(publicUrl(`/news/${slug}`)))?.status()).toBe(200);
  await expect(visitor).toHaveTitle('First title — News — Fadi Al Hazim');
  await expect(visitor.getByRole('heading', { name: 'First title' })).toBeVisible();

  await page.reload();
  await page.locator('.admin-news-manager button', { hasText: 'First title' }).click();
  await page.getByLabel('Title').fill('Second title');
  await page.locator('.admin-news-manager textarea').fill('Second body.');
  await save.click();
  await expect.poll(async () => {
    await visitor.goto(publicUrl(`/news/${slug}`));
    return visitor.locator('.news-detail').innerText();
  }).toMatch(/Second title[\s\S]*Second body\./i);

  await page.reload();
  await page.locator('.admin-news-manager button', { hasText: 'Second title' }).click();
  await expect(page.locator('.admin-news-manager textarea')).toHaveValue('Second body.');
  await page.getByRole('button', { name: 'Delete post' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect.poll(async () => (await visitor.goto(publicUrl(`/news/${slug}`)))?.status()).toBe(404);
});
