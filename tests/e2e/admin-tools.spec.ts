import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const mark = randomUUID().slice(0, 8);
const id = randomUUID();

test.use({ storageState: SESSION_FILE });
test.beforeEach(({ page }) => page.goto('/'));
test.afterAll(async () => {
  const db = serviceClient();
  await db.from('manual_news').delete().eq('id', id).throwOnError();
  await db.from('content_items').delete().eq('id', id).throwOnError();
});

/** Calls the API from the page, with the owner's session. */
const call = (page: Page, method: string, path: string, body?: unknown) =>
  page.evaluate(
    async ({ method, path, body }) => {
      const response = await fetch(`/api/admin/${path}`, { method, body: body ? JSON.stringify(body) : undefined });
      return {
        ...(await response.json()),
        status: response.status,
        download: response.headers.get('content-disposition'),
      };
    },
    { method, path, body },
  );

test('a scheduled post cannot change, and is published by the database at its time', async ({ page }) => {
  test.setTimeout(120_000);
  const item = `items/news/${id}`;
  const link = {
    type: 'text',
    text: 'link',
    marks: [{ type: 'link', attrs: { href: `https://fadialhazim.com/news/gone-${mark}` } }],
  };
  const snapshot = {
    title: 'Later',
    slug: `later-${mark}`,
    summary: 'Soon',
    cover: null,
    fields: {},
    body: { type: 'doc', content: [{ type: 'paragraph', content: [link] }] },
  };
  await call(page, 'PUT', `${item}/draft`, { baseVersion: 0, snapshot });
  const schedule = (publishAt: unknown) => call(page, 'PUT', `${item}/schedule`, { baseVersion: 1, publishAt });
  for (const time of ['2020-01-01T00:00:00Z', 'soon', '+275000-01-01T00:00:00Z', undefined])
    expect(await schedule(time)).toMatchObject({ status: 400, field: 'publishAt' });

  expect(await schedule('2099-01-01T00:00:00Z')).toMatchObject({
    status: 200,
    schedule: { announce: false, error: null },
  });
  expect(await call(page, 'PUT', `${item}/draft`, { baseVersion: 1, snapshot })).toMatchObject({
    status: 409,
    code: 'scheduled',
  });
  const listed = (await call(page, 'GET', 'items?kind=news')).items.find((entry: { id: string }) => entry.id === id);
  expect(new Date(listed.schedule.publishAt).getUTCFullYear()).toBe(2099);
  expect(await call(page, 'DELETE', `${item}/schedule`, {})).toMatchObject({ status: 200, schedule: null });
  expect(await call(page, 'DELETE', `${item}/schedule`, {})).toMatchObject({
    status: 409,
    code: 'conflict',
    current: { version: 1, schedule: null },
  });

  expect((await schedule(new Date(Date.now() + 2000).toISOString())).status).toBe(200);
  await expect
    .poll(async () => (await fetch(`${PUBLIC}/news/later-${mark}`)).status, { timeout: 90_000, intervals: [3000] })
    .toBe(200);
  expect(await call(page, 'GET', item)).toMatchObject({ state: 'live', version: 2, schedule: null });

  // The post links to a page that does not exist, and the job has just run.
  const report = await call(page, 'GET', 'diagnostics');
  expect(report).toMatchObject({
    database: { ok: true },
    storage: { ok: true },
    media: { ok: true },
    links: { ok: true },
    schedule: { ok: true, running: true },
  });
  expect(report.links.broken).toContainEqual({ kind: 'news', id, title: 'Later', href: link.marks[0].attrs.href });
});

test('the export holds the content, and nothing about visitors', async ({ page }) => {
  const file = await call(page, 'GET', 'export');
  expect(file.status).toBe(200);
  expect(file.download).toMatch(/^attachment; filename="fadialhazim-\d{4}-\d\d-\d\d\.json"$/);
  expect(file.tables.site_profile).toHaveLength(1);
  expect(Object.keys(file.tables)).not.toContain('contact_messages');
  expect(JSON.stringify(file)).not.toContain('visitor_hash');
});

test('an item from the export can be restored as a draft, also after it was deleted for good', async ({ page }) => {
  const restored = randomUUID();
  const path = `items/news/${restored}`;
  const paragraph = { type: 'paragraph', content: [{ type: 'text', text: 'The first text' }] };
  const snapshot = {
    title: 'Kept',
    slug: `kept-${mark}`,
    summary: 'In the copy',
    cover: { src: '/portrait.jpg', alt: 'A portrait', focalX: 0, focalY: 20 },
    fields: {},
    body: { type: 'doc', content: [paragraph] },
  };
  await call(page, 'PUT', `${path}/draft`, { baseVersion: 0, snapshot });
  expect((await call(page, 'POST', `${path}/publish`, { baseVersion: 1 })).status).toBe(200);

  const { items } = await call(page, 'GET', 'export');
  const copy = items.find((item: { id: string }) => item.id === restored);
  expect(copy).toMatchObject({ kind: 'news', isPublic: true, snapshot: { ...snapshot, fields: {} } });

  expect((await call(page, 'POST', `${path}/trash`, { baseVersion: 2 })).status).toBe(200);
  expect((await call(page, 'DELETE', path, { baseVersion: 3 })).status).toBe(200);
  expect((await call(page, 'GET', path)).status).toBe(404);

  const saved = await call(page, 'PUT', `${path}/draft`, { baseVersion: 0, snapshot: copy.snapshot });
  expect(saved).toMatchObject({ status: 200, version: 1 });
  expect(await call(page, 'GET', path)).toMatchObject({ state: 'draft', draft: copy.snapshot, live: null });
  expect((await fetch(`${PUBLIC}/news/kept-${mark}`)).status).toBe(404);
  expect((await call(page, 'DELETE', `${path}/draft`, { baseVersion: 1 })).status).toBe(200);
});

test('visitors cannot use these routes', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  await visitor.goto(new URL('/', page.url()).href);
  for (const path of ['export', 'diagnostics']) expect((await call(visitor, 'GET', path)).status).toBe(401);
  for (const method of ['PUT', 'DELETE'])
    expect((await call(visitor, method, `items/news/${id}/schedule`, {})).status).toBe(401);
});
