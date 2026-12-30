import { randomUUID } from 'node:crypto';
import { expect, test } from './fixtures';
import { serviceClient } from './owner';

const SITE = 'http://127.0.0.1:3111';
const PAGES = ['/', '/projects', '/journey', '/news', '/about', '/experiences', '/contact', '/privacy'];
const mark = randomUUID().slice(0, 8);
const DESTINATIONS = ['projects', 'journey'];
const slugIn = (destination: string) => `private-${mark}-${destination}`;
const WITH_COMMENTS = DESTINATIONS.map((destination) => `/${destination}/${slugIn(destination)}`);

test.use({ baseURL: SITE });

test.beforeAll(async () => {
  const threads = DESTINATIONS.map((destination) => ({
    title: 'Read in private',
    slug: slugIn(destination),
    destination,
    description: 'A page with reactions and comments.',
    status: 'published',
  }));
  const { error } = await serviceClient().from('threads').insert(threads);
  if (error) throw error;
});

test.afterAll(async () => {
  const { error } = await serviceClient().from('threads').delete().in('slug', DESTINATIONS.map(slugIn));
  if (error) throw error;
});

test('reading the site stores nothing, and does not contact Cloudflare', async ({ page, context }) => {
  const otherHosts = new Set<string>();
  page.on('request', (request) => {
    const { hostname } = new URL(request.url());
    if (hostname !== '127.0.0.1') otherHosts.add(hostname);
  });
  for (const path of [...PAGES, ...WITH_COMMENTS]) {
    await page.goto(path, { waitUntil: 'networkidle' });
    if (WITH_COMMENTS.includes(path)) await expect(page.getByRole('button', { name: /^Like/ })).toBeVisible();
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length), path).toBe(0);
  }
  expect(await context.cookies()).toEqual([]);
  expect([...otherHosts]).toEqual([]);
});

test('the visitor deletes everything that the browser stored', async ({ page, context }) => {
  await context.addCookies(
    ['portfolio-visitor', 'portfolio-contact-visitor'].map((name) => ({ name, value: 'a-code', url: SITE })),
  );
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy and cookies' }).click();
  await expect(page).toHaveURL('/privacy');
  await page.evaluate(() => localStorage.setItem('portfolio-theme', 'light'));
  await page.getByRole('button', { name: 'Delete what this browser stored' }).click();
  await expect(page.getByText('This browser has nothing left from this site.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  expect(await context.cookies()).toEqual([]);
});
