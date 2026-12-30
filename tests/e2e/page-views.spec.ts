import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

test.use({ storageState: SESSION_FILE });

async function clean() {
  const { error } = await db.from('page_views').delete().gte('day', '2000-01-01');
  if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

test('views are shown for a period, by day and by page', async ({ page }) => {
  const { error } = await db.from('page_views').insert([
    { path: '/journey', title: 'Journey', day: daysAgo(3), views: 12 },
    { path: '/projects', title: 'Projects', day: daysAgo(3), views: 4 },
    { path: '/projects', title: 'Projects', day: daysAgo(12), views: 6 },
  ]);
  if (error) throw error;
  await page.goto('/views');
  await expect(page.getByText('22 views', { exact: false }).first()).toBeVisible();
  const pages = page.getByRole('region', { name: 'Pages' }).getByRole('listitem');
  await expect(pages.first()).toContainText('12');
  await page.getByRole('button', { name: '7 days' }).click();
  await expect(page.getByText('10 more than in the 7 days before.')).toBeVisible();
  await page.getByText('Show as a table').click();
  await expect(page.getByRole('row')).toHaveCount(8);
  await expect(page.getByRole('cell', { name: '16' })).toBeVisible();
  await page.getByRole('button', { name: 'A year' }).click();
  await page.getByText('Show as a table').click();
  await expect(page.getByRole('row')).toHaveCount(54);
});
