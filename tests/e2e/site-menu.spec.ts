import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const db = serviceClient();

test.use({ storageState: SESSION_FILE });

async function emptyMenu() {
  const { error } = await db
    .from('site_settings')
    .update({ value: { items: [] } })
    .eq('name', 'menu');
  if (error) throw error;
}
test.beforeEach(emptyMenu);
test.afterAll(emptyMenu);

test('the owner renames, moves and hides pages in the menu of the website', async ({ page, browser }) => {
  await page.goto('/texts');
  await page.getByRole('link', { name: 'Menu', exact: true }).click();
  await expect(page.getByLabel('Show News')).not.toBeChecked();
  await page.getByLabel(/^Name of Journey/).fill('My threads');
  await page.getByRole('button', { name: 'Move Journey up' }).click();
  await page.getByLabel('Show Experience').uncheck();
  await page.getByRole('button', { name: 'Save menu' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();

  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  await visitor.goto(`${PUBLIC}/about`);
  const links = visitor.getByRole('navigation', { name: 'Main' }).getByRole('link');
  await expect(links).toHaveText(['Home', 'My threads', 'About', 'Projects', 'Contact']);
  expect((await visitor.goto(`${PUBLIC}/experiences`))?.status()).toBe(200);
});

test('a menu without pages is refused', async ({ page }) => {
  await page.goto('/texts/menu');
  for (const name of ['Home', 'About', 'Journey', 'Projects', 'Experience', 'Contact'])
    await page.getByLabel(`Show ${name}`).uncheck();
  await page.getByRole('button', { name: 'Save menu' }).click();
  await expect(page.getByText('Show at least one page in the menu.')).toBeVisible();
});
