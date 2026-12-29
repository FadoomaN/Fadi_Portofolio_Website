import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const publicUrl = (path: string) => `http://127.0.0.1:3111${path}`;
const slug = 'e2e-content-item';
const id = randomUUID();

test.use({ storageState: SESSION_FILE });

test.afterAll(async () => {
  const db = serviceClient();
  for (const { error } of [
    await db.from('manual_news').delete().eq('id', id),
    await db.from('content_items').delete().eq('id', id),
  ]) if (error) throw error;
});

/** Calls the API from the page, with the owner's session. */
const call = (page: Page, method: string, path: string, body?: unknown) =>
  page.evaluate(async ({ method, path, body }) => {
    const response = await fetch(`/api/admin/items${path}`, { method, body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, ...(await response.json()) };
  }, { method, path, body });

const snapshot = (title: string, address = slug) => ({
  title, slug: address, summary: 'A short summary', cover: null, fields: {},
  body: {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Section' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Plain ' }, { type: 'text', text: 'and bold', marks: [{ type: 'bold' }] }] },
      { type: 'codeBlock', attrs: { language: 'c', filename: 'main.c' }, content: [{ type: 'text', text: 'int main(void) {}' }] },
    ],
  },
});

test('draft, publish, edit, move, unpublish, trash and recover', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  const visit = async (address = slug) => (await visitor.goto(publicUrl(`/news/${address}`)))?.status();
  const item = `/news/${id}`;
  await page.goto('/');

  // A draft is saved, but nobody can see it.
  expect(await call(page, 'PUT', `${item}/draft`, { snapshot: snapshot('First'), baseVersion: 0 })).toMatchObject({ status: 200, version: 1 });
  expect(await visit()).toBe(404);

  expect(await call(page, 'POST', `${item}/publish`, { baseVersion: 1 })).toMatchObject({ status: 200, version: 2, slug });
  expect(await visit()).toBe(200);
  await expect(visitor.getByRole('heading', { name: 'First', level: 1 })).toBeVisible();
  await expect(visitor).toHaveTitle('First — News — Fadi Al Hazim');
  await expect(visitor.locator('meta[name=description]')).toHaveAttribute('content', 'A short summary');
  await expect(visitor.getByRole('heading', { name: 'Section', level: 2 })).toBeVisible();
  await expect(visitor.locator('.news-detail strong')).toHaveText('and bold');
  await expect(visitor.locator('.project-code code')).toHaveText('int main(void) {}');
  await visitor.goto(publicUrl('/'));
  await expect(visitor.getByText('A short summary')).toBeVisible();

  // Editing does not change the page until it is published.
  await call(page, 'PUT', `${item}/draft`, { snapshot: snapshot('Second', `${slug}-moved`), baseVersion: 2 });
  await visit();
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('First');
  expect(await call(page, 'GET', item)).toMatchObject({ state: 'changed', version: 3, live: { title: 'First' }, draft: { title: 'Second' } });

  // A tab that is behind gets the newer text back.
  const conflict = await call(page, 'PUT', `${item}/draft`, { snapshot: snapshot('Old tab'), baseVersion: 2 });
  expect(conflict).toMatchObject({ status: 409, code: 'conflict', current: { version: 3, snapshot: { title: 'Second' } } });

  // The old address leads to the new one.
  expect(await call(page, 'POST', `${item}/publish`, { baseVersion: 3 })).toMatchObject({ status: 200, redirectedFrom: slug });
  expect(await visit()).toBe(200);
  expect(new URL(visitor.url()).pathname).toBe(`/news/${slug}-moved`);
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Second');

  const { revisions } = await call(page, 'GET', `${item}/revisions`);
  expect(revisions.map((revision: { title: string }) => revision.title)).toEqual(['Second', 'First']);
  expect(await call(page, 'GET', `${item}/revisions/${revisions[1].id}`)).toMatchObject({ snapshot: { title: 'First' } });

  expect(await call(page, 'POST', `${item}/unpublish`, { baseVersion: 4 })).toMatchObject({ status: 200, state: 'archived' });
  expect(await visit(`${slug}-moved`)).toBe(404);
  await call(page, 'POST', `${item}/publish`, { baseVersion: 5 });
  expect(await visit(`${slug}-moved`)).toBe(200);
  await call(page, 'POST', `${item}/trash`, { baseVersion: 6 });
  expect(await visit(`${slug}-moved`)).toBe(404);

  const listed = async (query: string) =>
    (await call(page, 'GET', `?kind=news&${query}`)).items.filter((entry: { id: string }) => entry.id === id);
  expect(await listed('')).toEqual([]);
  expect(await listed('state=trashed')).toMatchObject([{ title: 'Second', state: 'trashed' }]);
  expect(await call(page, 'POST', `${item}/recover`, { baseVersion: 7 })).toMatchObject({ status: 200, trashedAt: null });
  expect(await listed('q=second')).toMatchObject([{ state: 'archived' }]);
});

test('a draft with unsupported content is refused with the reason', async ({ page }) => {
  await page.goto('/');
  const broken = { ...snapshot('Broken'), body: { type: 'doc', content: [{ type: 'iframe' }] } };
  expect(await call(page, 'PUT', `/news/${randomUUID()}/draft`, { snapshot: broken, baseVersion: 0 }))
    .toEqual({ status: 400, code: 'invalid', error: 'The text contains unsupported content: iframe.' });
});
