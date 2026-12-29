import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from './fixtures';
import { SESSION_FILE } from './owner';

const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test.use({ storageState: SESSION_FILE });

/** Uploads from the page itself. `page.request` would look up the real host name. */
async function upload(page: Page, type: string, content = PIXEL) {
  await page.goto('/');
  return page.evaluate(
    async ({ type, content }) => {
      const form = new FormData();
      const bytes = Uint8Array.from(atob(content), (character) => character.charCodeAt(0));
      form.set('file', new File([bytes], 'picture', { type }));
      const response = await fetch('/api/admin/media', { method: 'POST', body: form });
      return { status: response.status, body: await response.json() };
    },
    { type, content },
  );
}

test('the owner uploads an image that visitors can open by its address', async ({ page }) => {
  const saved = await upload(page, 'image/png');
  expect(saved.status).toBe(200);
  const image = await fetch(saved.body.url);
  expect(image.status).toBe(200);
  expect(Buffer.from(await image.arrayBuffer()).toString('base64')).toBe(PIXEL);
});

test('other file types are refused', async ({ page }) => {
  const drawing = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64');
  for (const type of ['image/svg+xml', 'image/png']) expect((await upload(page, type, drawing)).status, type).toBe(400);
});

test('an image in use cannot be deleted, and an unused one can', async ({ page }) => {
  const { body: image } = await upload(page, 'image/png');
  const call = (method: string, path: string, body?: unknown) =>
    page.evaluate(
      async ({ method, path, body }) => {
        const response = await fetch(`/api/admin/${path}`, { method, body: body ? JSON.stringify(body) : undefined });
        return { status: response.status, ...(await response.json()) };
      },
      { method, path, body },
    );
  expect(image).toMatchObject({ width: 1, height: 1, type: 'image/png', name: 'picture', usedIn: [] });
  expect(await call('PATCH', `media/${image.id}`, { alt: 'One blue pixel' })).toMatchObject({
    status: 200,
    alt: 'One blue pixel',
  });
  expect((await call('GET', 'media?q=blue+pixel')).items).toMatchObject([{ id: image.id, src: image.url }]);

  const news = randomUUID();
  // Content only takes https:// addresses, and the local storage has none.
  const cover = { src: image.url.replace('http:', 'https:'), alt: '', focalX: 50, focalY: 50 };
  const snapshot = {
    title: 'With a cover',
    slug: '',
    summary: '',
    cover,
    body: { type: 'doc', content: [] },
    fields: {},
  };
  expect((await call('PUT', `items/news/${news}/draft`, { snapshot, baseVersion: 0 })).status).toBe(200);
  expect(await call('DELETE', `media/${image.id}`, {})).toMatchObject({
    status: 409,
    code: 'in_use',
    current: [{ state: 'draft', kind: 'news', title: 'With a cover' }],
  });
  await call('DELETE', `items/news/${news}/draft`, { baseVersion: 1 });
  expect(await call('DELETE', `media/${image.id}`, {})).toMatchObject({ status: 200 });
  expect((await call('GET', 'media?q=blue+pixel')).items).toEqual([]);
  expect((await fetch(`${image.url}?after-delete`)).ok).toBe(false);
});
