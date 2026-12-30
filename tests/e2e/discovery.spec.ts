import { randomUUID } from 'node:crypto';
import { expect, test } from './fixtures';
import { serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const mark = randomUUID().slice(0, 8);
const thread = randomUUID();
const project = randomUUID();
const log = randomUUID();

test.beforeAll(async () => {
  const db = serviceClient();
  const published = { status: 'published' };
  await db
    .from('threads')
    .insert([
      { id: thread, title: 'Thread', slug: `found-${mark}`, destination: 'journey', ...published },
      { id: project, title: 'Robot & co', slug: `found-${mark}-robot`, destination: 'projects', ...published },
    ])
    .throwOnError();
  await db
    .from('thread_subthreads')
    .insert([
      { thread_id: thread, title: 'Story', slug: 'story', status: 'published' },
      { thread_id: thread, title: 'Draft', slug: 'draft', status: 'draft' },
    ])
    .throwOnError();
  await db
    .from('project_dev_logs')
    .insert({ id: log, project_id: project, title: 'First steps', slug: 'first', ...published })
    .throwOnError();
  await db.from('content_events').insert({ kind: 'devlog', item_id: log, event: 'published' }).throwOnError();
});

test.afterAll(async () => {
  const db = serviceClient();
  await db.from('content_events').delete().eq('item_id', log).throwOnError();
  await db.from('threads').delete().in('id', [thread, project]).throwOnError();
});

test('search engines find every public page, and no draft', async ({ request }) => {
  const sitemap = await (await request.get(`${PUBLIC}/sitemap.xml`)).text();
  for (const path of [
    '/about',
    `/journey/found-${mark}`,
    `/journey/found-${mark}/story`,
    `/projects/found-${mark}-robot`,
    `/projects/found-${mark}-robot/devlog/first`,
  ]) {
    expect(sitemap).toContain(`${path}</loc>`);
  }
  expect(sitemap).not.toContain('/draft');
  expect(sitemap).not.toContain('admin');
});

test('search engines may read the public site, but not the admin', async ({ request, page }) => {
  const robots = await (await request.get(`${PUBLIC}/robots.txt`)).text();
  expect(robots).toContain('Allow: /');
  expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);

  await page.goto('/login');
  const ofAdmin = await page.evaluate(async () => (await fetch('/robots.txt')).text());
  expect(ofAdmin).toContain('Disallow: /');
  expect(ofAdmin).not.toContain('Allow: /\n');
});

test('an app can follow the site', async ({ page }) => {
  await page.goto(`${PUBLIC}/about`);
  await expect(page.locator('link[type="application/rss+xml"]')).toHaveAttribute('href', '/feed.xml');
  const titles = await page.evaluate(async () => {
    const response = await fetch('/feed.xml');
    const feed = new DOMParser().parseFromString(await response.text(), 'application/xml');
    if (feed.querySelector('parsererror')) throw new Error('The feed is not valid XML');
    return [...feed.querySelectorAll('item > title')].map((title) => title.textContent);
  });
  expect(titles).toContain('Robot & co: First steps');
});
