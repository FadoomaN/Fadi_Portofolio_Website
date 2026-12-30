import { randomUUID } from 'node:crypto';
import { expect, test } from './fixtures';
import { checkedVisitorCookie } from './checked-visitor';
import { serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const threadId = randomUUID();
const slug = `travels-${threadId.slice(0, 8)}`;
const STORIES = 9;

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeAll(async () => {
  const db = serviceClient();
  const stories = Array.from({ length: STORIES }, (_, index) => ({
    id: randomUUID(),
    thread_id: threadId,
    title: `Day ${index + 1}`,
    share_title: `Travels, day ${index + 1}`,
    slug: `day-${index + 1}`,
    status: 'published',
    sort_order: index,
  }));
  const posts = stories.map((story, index) => ({
    thread_id: threadId,
    subthread_id: story.id,
    title: story.title,
    published_on: `2026-03-0${index + 1}`,
    status: 'published',
    content: 'What I saw.',
  }));
  const thread = { id: threadId, title: 'Travels', slug, destination: 'journey', status: 'published' };
  const draft = { ...stories[0], id: randomUUID(), title: 'Unfinished day', slug: 'unfinished', status: 'draft' };
  const results = [
    await db.from('threads').insert(thread),
    await db.from('thread_subthreads').insert([...stories, draft]),
    await db.from('thread_entries').insert(posts),
  ];
  for (const { error } of results) if (error) throw error;
});

test.afterAll(async () => {
  const { error } = await serviceClient().from('threads').delete().eq('id', threadId);
  if (error) throw error;
});

test('a visitor goes from Journey to a thread, a story and the next one', async ({ page }) => {
  await page.goto(`${PUBLIC}/journey`);
  const thread = page.getByRole('article').filter({ hasText: 'Travels' });
  await expect(thread).toContainText(`${STORIES} stories`);
  await expect(thread.getByRole('link', { name: `Day ${STORIES}` })).toHaveAttribute('href', /\/day-9$/);
  await thread.getByRole('link', { name: 'Travels' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Travels.');
  await expect(page.getByText('Unfinished day')).toHaveCount(0);
  await page.getByLabel('Find a story').fill('day 3');
  await expect(page.getByRole('list', { name: 'Stories in Travels' }).getByRole('article')).toHaveCount(1);
  await page.getByRole('link', { name: 'Day 3' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Day 3');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Travels, day 3');
  await page.context().addCookies([await checkedVisitorCookie(PUBLIC)]);
  await page.getByRole('button', { name: 'Like', exact: false }).first().click();
  await expect(page.getByRole('button', { name: /^Like 1/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Next Day 4' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Day 4');
});

test('an unpublished story is not found', async ({ page }) => {
  expect((await page.goto(`${PUBLIC}/journey/${slug}/unfinished`))?.status()).toBe(404);
});

test('a visitor reads a plain sentence when the web server answers instead of the application', async ({ page }) => {
  await page.goto(`${PUBLIC}/journey/${slug}/day-5`);
  const like = page.getByRole('button', { name: /^Like/ });
  await expect(like).toBeEnabled();
  await page.route('**/api/feedback', (route) =>
    route.fulfill({ status: 502, contentType: 'text/html', body: '<html>Bad gateway</html>' }),
  );
  await like.click();
  await expect(page.getByText('The website did not answer as it should.')).toBeVisible();
});
