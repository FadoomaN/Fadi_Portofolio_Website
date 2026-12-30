import { expect, test, type Page } from './fixtures';

test.use({ baseURL: 'http://127.0.0.1:3111' });

const root = (page: Page) => page.locator('html');
const speeds = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().iterations === Infinity)
      .map(({ playbackRate }) => playbackRate),
  );

test('typing "blueprint" draws the page, on the next page too, and Escape ends it', async ({ page }) => {
  await page.goto('/about');
  await expect(async () => {
    await page.keyboard.type('blueprint');
    await expect(root(page)).toHaveAttribute('data-blueprint', '', { timeout: 500 });
  }).toPass();
  await expect(page.getByText('This is how the page is built.')).toBeVisible();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Contact' }).click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(root(page)).toHaveAttribute('data-blueprint', '');
  await page.keyboard.press('Escape');
  await expect(root(page)).not.toHaveAttribute('data-blueprint');
});

test('three quick presses on the last line draw the page, without a keyboard', async ({ page }) => {
  await page.goto('/contact');
  await expect(async () => {
    await page.getByText('Built with care.').click({ clickCount: 3 });
    await expect(root(page)).toHaveAttribute('data-blueprint', '', { timeout: 500 });
  }).toPass();
  await page.getByRole('button', { name: 'Back to the page' }).click();
  await expect(root(page)).not.toHaveAttribute('data-blueprint');
});

test('a hurried processor runs faster for a while', async ({ page }) => {
  await page.goto('/');
  const processor = page.getByRole('button', { name: 'Pulse all circuits' });
  await expect(async () => {
    for (let press = 0; press < 5; press += 1) await processor.click();
    await expect(page.getByText('Overclocked')).toBeVisible({ timeout: 500 });
  }).toPass();
  // A new speed counts from the next frame.
  await expect.poll(() => speeds(page)).toContain(5);
  await expect(page.getByText('Overclocked')).toBeHidden({ timeout: 12_000 });
  await expect.poll(async () => new Set(await speeds(page))).toEqual(new Set([1]));
});

test('words that are typed in a field do nothing', async ({ page }) => {
  await page.goto('/contact');
  await page.getByRole('textbox', { name: 'Message' }).pressSequentially('blueprint overclock');
  await expect(root(page)).not.toHaveAttribute('data-blueprint');
  await expect(page.getByText('Overclocked')).toHaveCount(0);
});
