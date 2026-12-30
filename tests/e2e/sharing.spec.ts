import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();

test.use({ storageState: SESSION_FILE });

const clean = async () => {
  const { error } = await db.from('content_items').delete().like('draft->>title', 'E2E share%');
  if (error) throw error;
};
test.beforeEach(clean);
test.afterAll(clean);

test('an item shows how it looks in a search result and as a shared link', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'News post' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E share me');
  await page.getByLabel(/^Summary/).fill('What the page says.');
  await page.getByText('Search and sharing', { exact: true }).click();
  const result = page.getByRole('figure', { name: 'In a search result' });
  await expect(result).toContainText('E2E share me');
  await expect(result).toContainText('What the page says.');

  await page.getByLabel('Title for search and sharing').fill('Read this');
  await page.getByLabel(/^Description for search and sharing/).fill('Other words.');
  await expect(result).toContainText('Read this');
  await expect(page.getByRole('figure', { name: 'As a shared link' })).toContainText('Other words.');
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.reload();
  await page.getByText('Search and sharing', { exact: true }).click();
  await expect(page.getByLabel('Title for search and sharing')).toHaveValue('Read this');
});
