import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();

test.use({ storageState: SESSION_FILE });

async function clean() {
  const { error } = await db.from('content_items').delete().like('draft->>title', 'E2E calendar%');
  if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

test('a planned post is in the calendar on its day', async ({ page }) => {
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 15);
  const day = nextMonth.toLocaleDateString('en-CA');
  await page.goto('/content/news');
  await page.getByRole('button', { name: 'New news post' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E calendar post');
  await page.getByRole('textbox', { name: 'Article text' }).click();
  await page.keyboard.type('Soon.');
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.getByRole('button', { name: 'More ▾' }).click();
  await page.getByRole('button', { name: 'Publish later' }).click();
  await page.getByLabel(/^Date and time/).fill(`${day}T12:30`);
  await page.getByRole('button', { name: 'Schedule', exact: true }).click();
  await page.getByRole('button', { name: 'Back to content' }).click();

  await page.getByRole('link', { name: 'Calendar', exact: true }).click();
  const planned = page.getByRole('link', { name: /E2E calendar post/ });
  await expect(page.getByRole('button', { name: 'Today' })).toBeVisible();
  await expect(planned).toHaveCount(0);
  await page.getByRole('button', { name: 'The next month' }).click();
  await expect(page.getByRole('cell').filter({ has: planned })).toContainText('15');
  await expect(planned).toContainText('12:30 planned');
  await page.setViewportSize({ width: 390, height: 844 });
  await planned.click();
  await expect(page.getByRole('heading', { name: 'E2E calendar post is scheduled' })).toBeVisible();
});
