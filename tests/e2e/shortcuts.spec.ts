import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();
const SLUG = 'e2e-shortcut';

async function clean() {
  const { error } = await db.from('threads').delete().eq('slug', SLUG);
  if (error) throw error;
}

test.describe('in the admin', () => {
  test.use({ storageState: SESSION_FILE });
  test.beforeEach(clean);
  test.afterAll(clean);

  test('two keys lead to a page or a new item, but not while writing', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.keyboard.press('Control+/');
    const list = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(list).toContainText('Journey threads');
    await list.getByRole('button', { name: 'Close' }).click();

    await page.keyboard.type('gp');
    await expect(page).toHaveURL(/\/projects$/);
    await page.keyboard.type('nl');
    await expect(page).toHaveURL(/\/content\/devlog\/[0-9a-f-]{36}$/);
    await page.getByLabel('Title', { exact: true }).fill('');
    await page.keyboard.type('go gp');
    await expect(page).toHaveURL(/\/content\/devlog\//);
  });

  test('a public page leads to its own editor', async ({ page }) => {
    const { data, error } = await db
      .from('threads')
      .insert({ title: 'E2E shortcut', slug: SLUG, destination: 'projects', category: 'Test', description: 'A test.' })
      .select('id')
      .single();
    if (error) throw error;
    await page.goto(`/edit?page=/projects/${SLUG}`);
    await expect(page).toHaveURL(new RegExp(`/projects/${data.id}$`));
    await page.goto('/edit?page=/experiences');
    await expect(page).toHaveURL(/\/career$/);
    await page.goto('/edit?page=//example.com');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('navigation', { name: 'Admin pages' })).toBeVisible();
  });
});

test('typing "edit" on a public page asks the admin for that page', async ({ page }) => {
  await page.route('https://admin.fadialhazim.com/**', (route) => route.fulfill({ body: 'The admin' }));
  await page.goto('http://127.0.0.1:3111/about');
  await expect(async () => {
    await page.keyboard.type('edit');
    await expect(page).toHaveURL('https://admin.fadialhazim.com/edit?page=%2Fabout', { timeout: 1000 });
  }).toPass();
});

test('choosing a suggestion in the contact form causes no error', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  await page.goto('http://127.0.0.1:3111/contact');
  const field = page.locator('form input').first();
  await field.click();
  // Browsers fill a field with an event that names no key.
  await field.evaluate((input) => input.dispatchEvent(new Event('keydown', { bubbles: true })));
  expect(errors).toEqual([]);
});
