import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();
const COUNT = 40;

test.use({ storageState: SESSION_FILE });

const clean = async () => {
  const { error } = await db.from('experiences').delete().like('organization', 'E2E%');
  if (error) throw error;
};
test.afterAll(clean);
test.beforeEach(async () => {
  await clean();
  const { error } = await db.from('experiences').insert(
    Array.from({ length: COUNT }, (_, index) => ({
      role: `Job ${index + 1}`,
      organization: 'E2E works',
      employment_type: 'contract',
      start_date: `${2040 + index}-01-01`,
      end_date: `${2040 + index}-12-31`,
      sort_order: index,
      status: 'draft',
    })),
  );
  if (error) throw error;
});

test('forty career entries are searched, and sorted in one go', async ({ page }) => {
  await page.goto('/career');
  await page.getByLabel('Search entries').fill('job 23');
  await page.getByRole('button', { name: /Job 23/ }).click();
  await expect(page.getByLabel('Role')).toHaveValue('Job 23');

  await page.getByRole('button', { name: 'Change the order' }).click();
  const rows = page.getByRole('listitem');
  await page.getByLabel('Place of Job 23', { exact: true }).fill('1');
  await page.getByLabel('Place of Job 23', { exact: true }).press('Enter');
  await expect(rows.first()).toContainText('Job 23');
  await expect(rows.nth(1)).toContainText('Job 1 ');
  await page.getByRole('button', { name: 'Sort by start date' }).click();
  await expect(rows.first()).toContainText('Job 40');
  await page.getByRole('button', { name: 'Move Job 39 up' }).click();
  await page.getByRole('button', { name: 'Save order' }).click();

  const entries = page.getByRole('navigation', { name: 'Career entries' }).getByRole('button');
  await expect(entries.first()).toContainText('Job 39');
  await expect(page.getByLabel('Role')).toHaveValue('Job 23');
  await page.reload();
  await expect(entries.first()).toContainText('Job 39');
  await expect(entries.nth(1)).toContainText('Job 40');
});
