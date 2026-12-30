import { expect, test, type Page } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test.use({ storageState: SESSION_FILE });

async function clean() {
  const db = serviceClient();
  await db.from('content_items').delete().like('draft->>title', 'E2E%');
  const { data, error } = await db.from('media_assets').select('id, path').like('name', 'e2e-%');
  if (error) throw error;
  if (!data.length) return;
  await db.storage.from('media').remove(data.map(({ path }) => path));
  await db
    .from('media_assets')
    .delete()
    .in(
      'id',
      data.map(({ id }) => id),
    );
}
test.beforeEach(clean);
test.afterAll(clean);

const details = (page: Page) => page.getByRole('complementary', { name: 'Image details' });

async function addImage(page: Page, name: string) {
  await page.goto('/media');
  await page.getByLabel('Images to upload').setInputFiles({ name, mimeType: 'image/png', buffer: PNG });
  await expect(page.getByRole('status').filter({ hasText: 'Image added.' })).toBeVisible();
  await page.getByRole('button', { name }).click();
}

test('an image is added, described, found, used in a post, protected while in use, and deleted', async ({ page }) => {
  await addImage(page, 'e2e-harbour.png');
  await expect(details(page)).toContainText('1 × 1 px');
  await expect(details(page)).toContainText('Not used anywhere.');
  await details(page)
    .getByLabel(/^Description/)
    .fill('Boats in the harbour');
  await details(page).getByRole('button', { name: 'Save' }).click();
  await expect(details(page).getByRole('status')).toHaveText('Saved.');
  await page.getByLabel('Search images').fill('boats');
  await expect(page.getByRole('status').filter({ hasText: '1 found' })).toBeVisible();

  await page.goto('/content/news');
  await page.getByRole('button', { name: 'New news post' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E harbour');
  await page.getByRole('button', { name: 'Insert ▾' }).click();
  await page.getByRole('button', { name: 'Image from the library' }).click();
  const dialog = page.getByRole('dialog', { name: 'Choose an image' });
  await dialog.getByLabel('Search images').fill('boats');
  await page.keyboard.press('Enter');
  await dialog.getByRole('button', { name: /e2e-harbour/ }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.document-section').getByLabel('Description for screen readers')).toHaveValue(
    'Boats in the harbour',
  );
  await expect(page.getByText('All changes saved')).toBeVisible();
  const post = page.url();

  await page.goto('/media');
  await page.getByRole('button', { name: /e2e-harbour/ }).click();
  await expect(details(page).getByRole('link', { name: 'News post: E2E harbour' })).toBeVisible();
  await expect(details(page).getByRole('button', { name: 'Delete image' })).toHaveCount(0);
  await details(page).getByRole('link', { name: 'News post: E2E harbour' }).click();
  await expect(page).toHaveURL(post);

  await page.locator('.document-section').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.goto('/media');
  await page.getByRole('button', { name: /e2e-harbour/ }).click();
  await details(page).getByRole('button', { name: 'Delete image' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByRole('button', { name: /e2e-harbour/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Media', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /e2e-harbour/ })).toHaveCount(0);
});

test('a file that is not an image is refused by name, and the other files are kept', async ({ page }) => {
  await page.goto('/media');
  await page.getByLabel('Images to upload').setInputFiles([
    { name: 'e2e-good.png', mimeType: 'image/png', buffer: PNG },
    { name: 'e2e-bad.png', mimeType: 'image/png', buffer: Buffer.from('not an image') },
  ]);
  await expect(page.getByRole('alert').filter({ hasText: 'e2e-bad.png:' })).toBeVisible();
  await expect(page.getByRole('button', { name: /e2e-good/ })).toBeVisible();
});

test('a description that is not saved is not lost without asking', async ({ page }) => {
  await addImage(page, 'e2e-one.png');
  await details(page)
    .getByLabel(/^Description/)
    .fill('Not saved');
  page.once('dialog', (question) => question.dismiss());
  await details(page).getByRole('button', { name: 'Close' }).click();
  await expect(details(page).getByLabel(/^Description/)).toHaveValue('Not saved');
});

test('an image that was put to use meanwhile is not deleted, and the details say where it is', async ({ page }) => {
  await addImage(page, 'e2e-late.png');
  const src = await details(page).locator('img').getAttribute('src');
  const document = { type: 'doc', content: [{ type: 'image', attrs: { src, alt: '' } }] };
  const id = crypto.randomUUID();
  const call = (path: string, method: string, body: unknown) =>
    page.evaluate(
      async ([to, how, data]) => {
        const answer = await fetch(to, { method: how, headers: { 'Content-Type': 'application/json' }, body: data });
        return { status: answer.status, ...(await answer.json()) };
      },
      [`/api/admin/items/news/${id}/${path}`, method, JSON.stringify(body)] as const,
    );
  const remove = async () => {
    await details(page).getByRole('button', { name: 'Delete image' }).click();
    await page.getByRole('button', { name: 'Delete permanently' }).click();
  };
  const snapshot = {
    title: 'E2E late',
    slug: 'e2e-late',
    body: { type: 'doc', content: [{ type: 'paragraph' }] },
    fields: {},
  };
  const link = details(page).getByRole('link', { name: 'News post: E2E late' });
  expect(await call('draft', 'PUT', { baseVersion: 0, snapshot })).toMatchObject({ status: 200, version: 1 });
  expect((await call('set-aside', 'POST', { snapshot: { ...snapshot, body: document } })).status).toBeLessThan(300);
  await remove();
  await expect(details(page).getByRole('alert')).toContainText('Earlier versions still show this image.');
  await expect(link).toBeVisible();
  await expect(details(page).getByText('In an earlier version')).toBeVisible();

  expect(await call('draft', 'PUT', { baseVersion: 1, snapshot: { ...snapshot, body: document } })).toMatchObject({
    status: 200,
  });
  await remove();
  await expect(details(page).getByRole('alert')).toContainText('still in use');
  await expect(details(page).getByText('In the draft')).toBeVisible();
  await expect(details(page).getByRole('button', { name: 'Delete image' })).toHaveCount(0);
});

test('a new image is shown although a search was active', async ({ page }) => {
  await page.goto('/media');
  await page.getByLabel('Search images').fill('nothing has this name');
  await page.getByLabel('Images to upload').setInputFiles({ name: 'e2e-new.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByRole('button', { name: /e2e-new/ })).toBeVisible();
  await expect(page.getByLabel('Search images')).toHaveValue('');
});
