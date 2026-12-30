import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const block = randomUUID();
const other = randomUUID();
const news = randomUUID();
const slug = `e2e-block-${news.slice(0, 8)}`;

test.use({ storageState: SESSION_FILE });

test.afterAll(async () => {
  const db = serviceClient();
  for (const { error } of [
    await db.from('manual_news').delete().eq('id', news),
    await db.from('content_items').delete().eq('id', news),
    await db.from('shared_blocks').delete().in('id', [block, other]),
  ])
    if (error) throw error;
});

/** Calls the API from the page, with the owner's session. */
const call = (page: Page, method: string, path: string, body?: unknown) =>
  page.evaluate(
    async ({ method, path, body }) => {
      const response = await fetch(`/api/admin/${path}`, { method, body: body ? JSON.stringify(body) : undefined });
      return { ...(await response.json()), status: response.status };
    },
    { method, path, body },
  );

const doc = (...content: object[]) => ({ type: 'doc', content });
const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

test('a block changes on the page that shows it, and stays private before that', async ({ page, browser }) => {
  await page.goto('/');
  const path = `blocks/${block}`;
  const name = `Robot ${slug}`;
  const created = await call(page, 'PUT', path, { name, document: doc(paragraph('First words')), updatedAt: null });
  expect(created).toMatchObject({ status: 200, id: block, name, usedOn: [] });

  const body = doc(paragraph('Before the block'), { type: 'sharedBlock', attrs: { id: block } });
  const snapshot = { title: 'With a block', slug, summary: '', cover: null, body, fields: {} };
  const draft = await call(page, 'PUT', `items/news/${news}/draft`, { baseVersion: 0, snapshot });
  expect(draft.status).toBe(200);
  const usedOn = [{ kind: 'news', id: news, title: 'With a block', state: 'draft' }];
  expect(await call(page, 'GET', path)).toMatchObject({ usedOn });
  await page.goto(`/preview/news/${news}`);
  await expect(page.getByText('First words')).toBeVisible();

  const published = await call(page, 'POST', `items/news/${news}/publish`, { baseVersion: draft.version });
  expect(published.status).toBe(200);
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  await visitor.goto(`${PUBLIC}/news/${slug}`);
  await expect(visitor.getByText('First words')).toBeVisible();

  const changed = await call(page, 'PUT', path, {
    name,
    document: doc(paragraph('Other words')),
    updatedAt: created.updatedAt,
  });
  expect(changed).toMatchObject({ status: 200, usedOn: [{ ...usedOn[0], state: 'public' }] });
  await visitor.reload();
  await expect(visitor.getByText('Other words')).toBeVisible();
  await expect(visitor.getByText('First words')).toHaveCount(0);
  await expect(visitor.locator('meta[name="description"]')).toHaveAttribute('content', /Before the block.*Other words/);
  await visitor.goto(`${PUBLIC}/news`);
  await expect(visitor.getByText(/Before the block.*Other words/)).toBeVisible();

  for (const address of [path, `blocks/${block.toUpperCase()}`]) {
    expect(await call(page, 'DELETE', address)).toMatchObject({
      status: 409,
      code: 'in_use',
      current: [{ id: news, state: 'public' }],
    });
  }
});

test('a block is protected from an older tab and from an invalid text', async ({ page }) => {
  await page.goto('/');
  const path = `blocks/${other}`;
  const name = `Other ${slug}`;
  const text = { name, document: doc(paragraph('Text')) };
  const created = await call(page, 'PUT', path, { ...text, updatedAt: null });
  const saved = await call(page, 'PUT', path, { ...text, name: `${name} 2`, updatedAt: created.updatedAt });
  expect(saved.status).toBe(200);
  expect(await call(page, 'PUT', path, { ...text, updatedAt: created.updatedAt })).toMatchObject({
    status: 409,
    code: 'conflict',
    current: { name: `${name} 2`, usedOn: [] },
  });

  const { updatedAt } = saved;
  const nested = doc({ type: 'sharedBlock', attrs: { id: block } });
  expect(await call(page, 'PUT', path, { name: ' ', document: text.document, updatedAt })).toMatchObject({
    status: 400,
    field: 'name',
  });
  expect(await call(page, 'PUT', path, { name, document: nested, updatedAt })).toMatchObject({ status: 400 });
  expect(
    await call(page, 'PUT', `blocks/${randomUUID()}`, { ...text, name: `${name} 2`, updatedAt: null }),
  ).toMatchObject({ status: 400, field: 'name' });

  expect((await call(page, 'DELETE', path)).status).toBe(200);
  expect((await call(page, 'GET', path)).status).toBe(404);
  expect((await call(page, 'GET', 'blocks')).blocks).not.toContainEqual(expect.objectContaining({ id: other }));
});
