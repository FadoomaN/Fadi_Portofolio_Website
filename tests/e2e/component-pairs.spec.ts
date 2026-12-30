import { expect, test, type Page } from './fixtures';

test.use({ baseURL: 'http://127.0.0.1:3111' });

const game = (page: Page) => page.getByRole('dialog', { name: 'Component pairs' });
const card = (page: Page, number: number) => game(page).getByRole('button', { name: new RegExp(`^Card ${number},`) });
const CARDS = 12;

/** Turns a card with the keyboard, and says what is on it. */
async function look(page: Page, number: number) {
  await card(page, number).press('Enter');
  const label = await card(page, number).getAttribute('aria-label');
  return label!.split(', ')[1];
}

test('typing "memory" opens the pairs, and all of them can be found with the keyboard', async ({ page }) => {
  await page.goto('/about');
  await expect(async () => {
    await page.keyboard.type('memory');
    await expect(game(page)).toBeVisible({ timeout: 1000 });
  }).toPass();
  const places = new Map<string, number[]>();
  for (let number = 1; number <= CARDS; number += 1) {
    const part = await look(page, number);
    places.set(part, [...(places.get(part) ?? []), number]);
  }
  expect(places.size).toBe(CARDS / 2);
  // Cards that were found by chance while looking stay open, and pressing them again does nothing.
  for (const [first, second] of places.values()) {
    await card(page, first).press('Enter');
    await card(page, second).press('Enter');
  }
  await expect(game(page).getByRole('status')).toHaveText(/^All connected in \d+ tries!$/);
  await expect(game(page)).toContainText('Best');
  await game(page).getByRole('button', { name: 'Play again' }).click();
  await expect(game(page).getByRole('status')).toHaveText('0 of 6 pairs · 0 tries');
});

test('the loose wire on a page that does not exist leads to the game on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/nope');
  const wire = page.getByRole('button', { name: 'Loose wire' });
  await expect(async () => {
    await wire.click();
    await expect(page.getByRole('button', { name: 'Play it' })).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByRole('button', { name: 'Play it' }).click();
  await expect(card(page, CARDS)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
