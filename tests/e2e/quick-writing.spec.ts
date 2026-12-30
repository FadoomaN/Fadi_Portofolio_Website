import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test.use({ storageState: SESSION_FILE });

async function clean() {
  for (const { error } of [
    await db.from('content_items').delete().like('draft->>title', 'E2E quick%'),
    await db.from('manual_news').delete().like('title', 'E2E quick%'),
    await db.from('manual_news').delete().eq('title', 'مرحبا'),
  ])
    if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

test('a quick post survives a closed browser and is published from a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Quick post' }).click();
  const publish = page.getByRole('button', { name: 'Publish now' });
  await expect(publish).toBeDisabled();
  await page.getByLabel('Title').fill('E2E quick news');
  await page.getByLabel('Text').fill('First line\n\nSecond line');

  await page.reload();
  await expect(page.getByLabel('Title')).toHaveValue('E2E quick news');
  await publish.click();
  await expect(page.getByRole('link', { name: 'See it on the website' })).toHaveAttribute(
    'href',
    'https://fadialhazim.com/news/e2e-quick-news',
  );
  await expect(page.getByLabel('Title')).toHaveValue('');

  await page.getByLabel('Title').fill('E2E quick news');
  await page.getByLabel('Text').fill('Again');
  await publish.click();
  await expect(page.getByText('Another post has almost the same title')).toBeVisible();
  await page.getByRole('button', { name: 'Continue in the editor' }).click();
  await expect(page.getByRole('textbox', { name: 'Article text' })).toHaveText('Again');

  await page.goto('/content/quick');
  await expect(page.getByLabel('Title')).toHaveValue('');
});

const titles = async () => {
  const { data } = await db.from('manual_news').select('title').like('title', 'E2E quick%').order('title');
  return data?.map(({ title }) => title);
};
const slowly = (page: Page, path: string) =>
  page.route(path, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });

test('a quick post never replaces one that is public', async ({ page, context }) => {
  await page.goto('/content/quick');
  await page.getByLabel('Title').fill('E2E quick a');
  await page.getByLabel('Text').fill('Text');
  const other = await context.newPage();
  await other.goto('/content/quick');
  await expect(other.getByLabel('Title')).toHaveValue('E2E quick a');
  await page.getByRole('button', { name: 'Publish now' }).click();
  await expect(page.getByText('Published.')).toBeVisible();
  await other.getByLabel('Title').fill('E2E quick b');
  await other.getByRole('button', { name: 'Publish now' }).click();
  await expect(other.getByText('Published.')).toBeVisible();
  expect(await titles()).toEqual(['E2E quick a', 'E2E quick b']);

  // Leaving before the answer arrives, and coming back.
  await slowly(page, '**/publish');
  await page.getByLabel('Title').fill('E2E quick c');
  await page.getByLabel('Text').fill('Text');
  await page.getByRole('button', { name: 'Publish now' }).click();
  await page.getByRole('link', { name: 'Private notes' }).click();
  await expect(page.getByRole('heading', { name: 'Private notes' })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Title')).toHaveValue('');
  expect(await titles()).toEqual(['E2E quick a', 'E2E quick b', 'E2E quick c']);
});

test('a quick post waits for its photo, and can have a title without Latin letters', async ({ page }) => {
  await page.goto('/content/quick');
  await page.getByLabel('Title').fill('مرحبا');
  await page.getByLabel('Text').fill('E2E quick text');
  await slowly(page, '**/api/admin/**');
  const publish = page.getByRole('button', { name: 'Publish now' });
  await page.locator('input[type=file]').setInputFiles({ name: 'dot.png', mimeType: 'image/png', buffer: PNG });
  await expect(publish).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Replace image' })).toBeVisible();
  await publish.click();
  await expect(page.getByRole('link', { name: 'See it on the website' })).toHaveAttribute(
    'href',
    /\/news\/\d{4}-\d\d-\d\d-[0-9a-f]{4}$/,
  );
});

test('a dev log starts with the headings of its kind', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dev log' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E quick log');
  await page.getByRole('button', { name: 'A failure' }).click();
  const text = page.getByRole('textbox', { name: 'Article text' });
  await expect(text.getByRole('heading')).toHaveText([
    'What happened',
    'Why it happened',
    'How I fixed it',
    'What I learned',
  ]);
  await expect(page.getByLabel('Tag')).toHaveValue('Failure');
  await expect(page.getByRole('button', { name: 'A failure' })).toHaveCount(0);
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.reload();
  await expect(text.getByRole('heading')).toHaveCount(4);

  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  const question = page.getByRole('alertdialog', { name: 'Publish anyway' });
  await expect(question).toContainText('no text under “What happened”');
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toHaveCount(0);

  // Writing instead of answering ends the question. A new empty heading must not bring it back.
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await text.getByRole('heading').last().click();
  await page.keyboard.press('End');
  await page.keyboard.type(' from it all');
  await expect(question).toHaveCount(0);
  await page.keyboard.type(' in the end');
  await expect(text.getByRole('heading').last()).toHaveText('What I learned from it all in the end');
  await expect(question).toHaveCount(0);
  await expect(page.getByText('All changes saved')).toBeVisible();
  await expect(page.getByText('Draft', { exact: true })).toBeVisible();
});
