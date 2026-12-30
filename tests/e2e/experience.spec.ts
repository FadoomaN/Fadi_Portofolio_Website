import { expect, test, type Page } from './fixtures';
import { serviceClient } from './owner';

test.use({ baseURL: 'http://127.0.0.1:3111' });

const COUNT = 35;
const roleOf = (number: number) => `E2E role ${String(number).padStart(2, '0')}`;

test.beforeAll(async () => {
  const experiences = Array.from({ length: COUNT }, (_, index) => ({
    role: roleOf(index + 1),
    organization: index === 6 ? 'x'.repeat(120) : 'E2E career',
    summary: `What role ${index + 1} was about.`,
    location: index === 30 ? 'Kiruna' : 'Malmö',
    start_date: '2010-01-01',
    end_date: '2010-06-01',
    status: 'published',
    sort_order: -100 + index,
  }));
  const { error } = await serviceClient().from('experiences').insert(experiences);
  if (error) throw error;
});

test.afterAll(async () => {
  await serviceClient().from('experiences').delete().like('role', 'E2E role %');
});

const board = (page: Page) => page.getByRole('tablist');
const details = (page: Page) => page.getByRole('tabpanel');

test('every experience stands on the board, and shows its details when chosen', async ({ page }) => {
  await page.goto('/experiences');
  for (let number = 1; number <= COUNT; number += 1) {
    await expect(board(page).getByRole('tab', { name: roleOf(number) })).toBeVisible();
  }
  await board(page)
    .getByRole('tab', { name: roleOf(34) })
    .click();
  await expect(details(page)).toContainText('What role 34 was about.');
  await expect(details(page)).toContainText('Jan 2010 – Jun 2010');
  await expect(details(page).getByRole('heading')).toBeInViewport();
  await page.getByRole('button', { name: 'Next experience' }).click();
  await expect(board(page).getByRole('tab', { selected: true })).toContainText(roleOf(35));
});

test('the arrow keys follow the board and keep the focus', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/experiences');
  await board(page)
    .getByRole('tab', { name: roleOf(1) })
    .focus();
  await page.keyboard.press('ArrowRight');
  await expect(board(page).getByRole('tab', { name: roleOf(2) })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(board(page).getByRole('tab', { name: roleOf(6) })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(board(page).getByRole('tab', { name: roleOf(1) })).toBeFocused();
});

test('on a phone, the details open under the chosen component, which stays where it was', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/experiences');
  const topOf = async (number: number) => {
    const box = await board(page)
      .getByRole('tab', { name: roleOf(number) })
      .boundingBox();
    return box!.y;
  };
  const component = board(page).getByRole('tab', { name: roleOf(21) });
  // The place at the moment of the press, because the test may scroll the page before it presses.
  await component.evaluate((element) => {
    const remember = () => element.setAttribute('data-pressed-at', String(element.getBoundingClientRect().top));
    element.addEventListener('pointerdown', remember);
  });
  await component.click();
  await expect(details(page)).toContainText('What role 21 was about.');
  const pressedAt = Number(await component.getAttribute('data-pressed-at'));
  expect(Math.abs((await topOf(21)) - pressedAt)).toBeLessThan(2);
  const opened = (await details(page).boundingBox())!.y;
  expect(opened).toBeGreaterThan(await topOf(21));
  expect(opened).toBeLessThan(await topOf(23));
});

for (const width of [1440, 320]) {
  test(`the search leaves what matches on the board, ${width} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/experiences');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByRole('searchbox', { name: 'Find an experience' }).fill('kiruna');
    await expect(board(page).getByRole('tab')).toHaveCount(1);
    await expect(details(page)).toContainText('What role 31 was about.');
    await page.getByRole('searchbox', { name: 'Find an experience' }).fill('nowhere at all');
    await expect(page.getByText('No experience matches your search.')).toBeVisible();
  });
}

test('pressing the chosen component again changes nothing for the search', async ({ page }) => {
  await page.goto('/experiences');
  await board(page).getByRole('tab', { selected: true }).click();
  await page.getByRole('searchbox', { name: 'Find an experience' }).fill('kiruna');
  await expect(board(page).getByRole('tab')).toHaveCount(1);
  await expect(details(page)).toContainText('What role 31 was about.');
});
