import { expect, test } from './fixtures';
import { serviceClient } from './owner';

test.use({ baseURL: 'http://127.0.0.1:3111' });

const POSTS = 23;
const slugOf = (number: number) => `e2e-archive-${number}`;

test.beforeAll(async () => {
  const db = serviceClient();
  const posts = Array.from({ length: POSTS }, (_, number) => ({
    title: number === 0 ? `Post ${'x'.repeat(120)}` : `Archive post ${number}`,
    slug: slugOf(number),
    summary: number === 0 ? 'y'.repeat(150) : '',
    body: 'The text of the post.',
    published_at: new Date(Date.UTC(2020, 0, number + 1)).toISOString(),
  }));
  const saved = await db.from('manual_news').insert(posts).select('id,published_at');
  if (saved.error) throw saved.error;
  const events = saved.data.map(({ id, published_at }) => ({
    kind: 'news',
    item_id: id,
    event: 'published',
    happened_at: published_at,
  }));
  const { error } = await db.from('content_events').insert(events);
  if (error) throw error;
});

test.afterAll(async () => {
  const db = serviceClient();
  const { data } = await db.from('manual_news').delete().like('slug', 'e2e-archive-%').select('id');
  await db
    .from('content_events')
    .delete()
    .in(
      'item_id',
      (data ?? []).map(({ id }) => id),
    );
});

test('the archive reaches every post, 20 at a time', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'All news' }).click();
  await expect(page).toHaveURL(/\/news$/);
  await expect(page.getByRole('article')).toHaveCount(20);
  await page.getByRole('link', { name: 'Older' }).click();
  await expect(page).toHaveURL(/\/news\?page=2$/);
  await page.getByRole('link', { name: 'Archive post 1', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Archive post 1');
  await expect(page.getByRole('article')).toContainText('2 January 2020');
  await expect(page.getByRole('article')).toContainText('The text of the post.');
});

test('a post leads to other news and back to the archive', async ({ page }) => {
  await page.goto(`/news/${slugOf(1)}`);
  const more = page.getByRole('navigation', { name: 'More news' });
  await expect(more.getByRole('link')).toHaveCount(4);
  await more.getByRole('link', { name: 'All news' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('News & updates');
});

test('a title of one long word stays inside a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of [`/news/${slugOf(0)}`, '/news?page=2']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
  }
});
