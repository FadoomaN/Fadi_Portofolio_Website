import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();
const publicUrl = (path: string) => `http://127.0.0.1:3111${path}`;

test.use({ storageState: SESSION_FILE });

async function clean() {
  for (const { error } of [
    await db.from('content_items').delete().like('draft->>title', 'E2E%'),
    await db.from('manual_news').delete().like('slug', 'e2e-%'),
    await db.from('shared_blocks').delete().like('name', 'E2E%'),
  ])
    if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

const text = (page: Page) => page.getByRole('textbox', { name: 'Article text' });
const insertMenu = (page: Page) => page.getByRole('button', { name: 'Insert ▾' });

async function makeBlock(page: Page, name: string, content: string) {
  await page.goto('/content/blocks');
  await page.getByRole('button', { name: 'New block' }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await text(page).click();
  await page.keyboard.type(content);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/content\/blocks\/[0-9a-f-]{36}$/);
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue(name);
}

test('a block is written once, shown by a page, and changed there from one place', async ({ page, browser }) => {
  await makeBlock(page, 'E2E about the lab', 'The lab is a shelf.');
  const blockAddress = page.url();
  await insertMenu(page).click();
  await expect(page.getByRole('button', { name: 'Gallery' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reusable block' })).toHaveCount(0);

  await page.goto('/content/news');
  await page.getByRole('button', { name: 'New news post' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E with a block');
  await text(page).click();
  await insertMenu(page).click();
  await page.getByRole('button', { name: 'Reusable block' }).click();
  await page.getByRole('dialog', { name: 'Choose a block' }).getByRole('button', { name: 'E2E about the lab' }).click();
  await expect(page.locator('.shared-block')).toContainText('The lab is a shelf.');
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText('Published.')).toBeVisible();

  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  await visitor.goto(publicUrl('/news/e2e-with-a-block'));
  await expect(visitor.getByText('The lab is a shelf.')).toBeVisible();

  await page.goto(blockAddress);
  await expect(page.getByRole('complementary', { name: 'Where it is used' })).toContainText(
    'E2E with a block, news post, public',
  );
  await expect(page.getByRole('button', { name: 'Delete block' })).toBeDisabled();
  await text(page).click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('The lab is a room.');
  await page.getByRole('button', { name: 'Save and change 1 public page' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeFocused();
  await text(page).click();
  await page.keyboard.type('!');
  await expect(page.getByText('Unsaved changes')).toBeVisible();
  await page.keyboard.press('Backspace');
  await expect(page.getByText('Unsaved changes')).toHaveCount(0);
  await visitor.reload();
  await expect(visitor.getByText('The lab is a room.')).toBeVisible();
  await visitor.context().close();
});

test('a block changed in two tabs leads to a choice, and an unused one can be deleted', async ({ page, context }) => {
  await makeBlock(page, 'E2E contact', 'Write to me.');
  const other = await context.newPage();
  await other.goto(page.url());
  await other.getByLabel('Name', { exact: true }).fill('E2E contact, newer');
  await other.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(other.getByText('Saved.', { exact: true })).toBeVisible();

  await page.getByLabel('Name', { exact: true }).fill('E2E contact, mine');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Use the other version' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('E2E contact, newer');

  await page.getByRole('button', { name: 'Delete block' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByRole('heading', { name: 'Reusable blocks' })).toBeVisible();
  await expect(page.getByText('E2E contact')).toHaveCount(0);
});

test('a pasted block without a valid ID can be removed, and does not stop the page', async ({ page }) => {
  await page.goto('/content/news');
  await page.getByRole('button', { name: 'New news post' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E pasted block');
  await text(page).click();
  await text(page).evaluate((element) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/html', '<div data-section="sharedBlock" data-id="&quot;../categories&quot;"></div>');
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  });
  const block = page.locator('.document-section');
  await expect(block).toContainText('This block no longer exists.');
  await page.reload();
  await expect(block).toContainText('This block no longer exists.');
  await block.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('All changes saved')).toBeVisible();
});
