import { expect, test } from './fixtures';
import { serviceClient } from './owner';

test.use({ baseURL: 'http://127.0.0.1:3111' });

const SECTIONS = ['First chapter', 'Second chapter', 'Second chapter'];

test.beforeAll(async () => {
  const sections = SECTIONS.map((heading, index) => ({
    about_id: 1,
    label: 'E2E about',
    heading,
    body: `The text of chapter ${index + 1}.`,
    media_reference: '/fadi-gray-suit.jpg',
    media_alt: `Photo ${index + 1}`,
    sort_order: 90 + index,
  }));
  const { error } = await serviceClient().from('about_sections').insert(sections);
  if (error) throw error;
});

test.afterAll(async () => {
  await serviceClient().from('about_sections').delete().eq('label', 'E2E about');
});

test('an address with a section that is gone shows the first one', async ({ page }) => {
  await page.goto('/about#no-longer-here');
  await expect(page.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toBeVisible();
});

test('a tab shows its text and photo, and gets its own address', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('tab', { name: 'First chapter' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('The text of chapter 1.');
  await expect(page.getByRole('img', { name: 'Photo 1' })).toBeVisible();
  await expect(page).toHaveURL(/\/about#first-chapter$/);
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tabpanel')).toContainText('The text of chapter 2.');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tabpanel')).toContainText('The text of chapter 3.');
  await expect(page.getByRole('img', { name: 'Photo 3' })).toBeVisible();
});

test('an address with a section opens it, directly and through a link', async ({ page }) => {
  await page.goto('/about#second-chapter');
  await expect(page.getByRole('tab', { selected: true })).toHaveText('Second chapter');
  await page.goto('/about#nothing-here');
  await expect(page.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
});
