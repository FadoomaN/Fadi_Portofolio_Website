import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();

test.use({ storageState: SESSION_FILE });

async function clean() {
  for (const { error } of [
    await db.from('content_items').delete().like('draft->>title', 'E2E template%'),
    await db.from('content_templates').delete().like('name', 'E2E%'),
  ])
    if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

test('an item becomes a template, and a new item starts from it', async ({ page }) => {
  const saveAsTemplate = async () => {
    await page.getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Save as a template' }).click();
    await page.getByLabel(/^Name/).fill('E2E weekly');
    await page.getByRole('button', { name: 'Save template' }).click();
    await expect(page.getByText('Saved as a template.')).toBeVisible();
  };
  await page.goto('/');
  await page.getByRole('button', { name: 'Dev log' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E template week');
  await page.getByLabel('Date', { exact: true }).fill('2020-01-01');
  await page.getByLabel('Tag', { exact: true }).fill('Weekly');
  await saveAsTemplate();
  await page.getByLabel('Tag', { exact: true }).fill('Every week');
  await saveAsTemplate();
  await expect(page.getByText('All changes saved')).toBeVisible();
  const original = page.url();

  await page.getByRole('button', { name: '← Content' }).click();
  await page.getByRole('button', { name: /^New/ }).click();
  await page.getByRole('button', { name: 'From a template' }).click();
  await page.getByRole('button', { name: 'Start from E2E weekly' }).click();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('E2E template week');
  expect(page.url()).not.toBe(original);
  await expect(page.getByLabel('Tag', { exact: true })).toHaveValue('Every week');
  await expect(page.getByLabel('Date', { exact: true })).not.toHaveValue('2020-01-01');

  await page.goto('/content/templates');
  await page.getByRole('button', { name: 'Delete template' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByText('No templates yet.')).toBeVisible();
});
