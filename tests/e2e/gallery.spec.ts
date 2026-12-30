import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const LONG_CAPTION = 'The case, with a slot for the board and a hole for the cable. '.repeat(4).trim();
const image = (name: string) => ({ name: `e2e-gallery-${name}.png`, mimeType: 'image/png', buffer: PNG });

test.use({ storageState: SESSION_FILE });

async function clean() {
  const { error } = await db.from('manual_news').delete().like('slug', 'e2e-gallery%');
  if (error) throw error;
  await db.from('content_items').delete().like('draft->>title', 'E2E gallery%');
  const { data } = await db.from('media_assets').select('path').like('name', 'e2e-gallery%');
  if (data?.length) await db.storage.from('media').remove(data.map(({ path }) => path));
  await db.from('media_assets').delete().like('name', 'e2e-gallery%');
}
test.beforeEach(clean);
test.afterAll(clean);

test('a gallery is filled, ordered and published, and a visitor steps through it', async ({ page, browser }) => {
  await page.goto('/content/news');
  await page.getByRole('button', { name: 'New news post' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E gallery');
  await page.getByRole('textbox', { name: 'Article text' }).click();
  await page.getByRole('button', { name: 'Insert ▾' }).click();
  await page.getByRole('button', { name: 'Gallery', exact: true }).click();

  await page.getByLabel('Upload images').setInputFiles([image('one'), image('two'), image('three')]);
  const captions = page.getByLabel('Caption', { exact: true });
  await expect(captions).toHaveCount(3);
  await captions.nth(0).fill('The board');
  await captions.nth(1).fill(LONG_CAPTION);
  await page.getByLabel('Description for screen readers').nth(1).fill('A black case');
  await page.getByRole('button', { name: 'Remove image 3' }).click();
  await page.getByRole('button', { name: 'Move image 2 up' }).click();
  await page.getByLabel('Caption of the gallery').fill(`How it was built ${'x'.repeat(120)}`);
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.reload();
  await expect(captions.nth(0)).toHaveValue(LONG_CAPTION);
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Published.' })).toBeVisible();

  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  await visitor.goto('http://127.0.0.1:3111/news/e2e-gallery');
  await expect(visitor.getByText('How it was built')).toBeVisible();
  await visitor.getByRole('button', { name: 'Show image 1 of 2: A black case' }).click();
  const viewer = visitor.getByRole('dialog', { name: 'Gallery' });
  await expect(viewer.getByRole('img', { name: 'A black case' })).toBeVisible();
  await expect(viewer.getByText(LONG_CAPTION)).toBeVisible();
  await viewer.getByRole('button', { name: 'Next image' }).click();
  await expect(viewer.getByText('The board')).toBeVisible();
  await visitor.keyboard.press('ArrowRight');
  await expect(viewer.getByText(LONG_CAPTION)).toBeVisible();

  await visitor.setViewportSize({ width: 320, height: 700 });
  await expect(viewer.getByRole('img')).toBeInViewport({ ratio: 1 });
  await visitor.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(visitor.getByRole('button', { name: /^Show image 1/ })).toBeFocused();
  await visitor.getByRole('button', { name: /^Show image 1/ }).click();
  await expect(viewer.getByRole('img')).toBeInViewport({ ratio: 1 });
  await expect(viewer.getByRole('button', { name: 'Next image' })).toBeInViewport({ ratio: 1 });
  const width = await visitor.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(320);
});
