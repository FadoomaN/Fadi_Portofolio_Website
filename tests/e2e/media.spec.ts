import { expect, test, type Page } from '@playwright/test';
import { SESSION_FILE } from './owner';

const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test.use({ storageState: SESSION_FILE });

/** Uploads from the page itself. `page.request` would look up the real host name. */
async function upload(page: Page, type: string) {
  await page.goto('/');
  return page.evaluate(async ({ type, content }) => {
    const form = new FormData();
    const bytes = Uint8Array.from(atob(content), (character) => character.charCodeAt(0));
    form.set('file', new File([bytes], 'picture', { type }));
    const response = await fetch('/api/admin/media', { method: 'POST', body: form });
    return { status: response.status, body: await response.json() };
  }, { type, content: PIXEL });
}

test('the owner uploads an image that visitors can open by its address', async ({ page }) => {
  const saved = await upload(page, 'image/png');
  expect(saved.status).toBe(200);
  const image = await fetch(saved.body.url);
  expect(image.status).toBe(200);
  expect(Buffer.from(await image.arrayBuffer()).toString('base64')).toBe(PIXEL);
});

test('other file types are refused', async ({ page }) => {
  expect((await upload(page, 'image/svg+xml')).status).toBe(400);
});
