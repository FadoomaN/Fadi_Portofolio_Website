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
const list = (page: Page) => page.getByRole('region', { name: 'All experiences' });

test('a component shows its details, and the buttons go on to the next board', async ({ page }) => {
  await page.goto('/experiences');
  await expect(board(page).getByRole('tab')).toHaveCount(4);
  await board(page)
    .getByRole('tab', { name: roleOf(4) })
    .click();
  await expect(details(page)).toContainText('What role 4 was about.');
  await expect(details(page)).toContainText('Jan 2010 – Jun 2010');
  await page.getByRole('button', { name: 'Next experience' }).click();
  await expect(board(page).getByRole('tab', { selected: true })).toContainText(roleOf(5));
  await expect(board(page).getByRole('tab', { name: roleOf(4) })).toHaveCount(0);
});

test('the arrow keys go through every experience and keep the focus', async ({ page }) => {
  await page.goto('/experiences');
  await board(page)
    .getByRole('tab', { name: roleOf(1) })
    .focus();
  for (let press = 0; press < 4; press += 1) await page.keyboard.press('ArrowDown');
  await expect(board(page).getByRole('tab', { name: roleOf(5) })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(board(page).getByRole('tab', { name: roleOf(1) })).toBeFocused();
});

for (const width of [1440, 320]) {
  test(`the list finds one of ${COUNT} and mounts it on the board, ${width} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/experiences');
    await page.getByRole('button', { name: /See all/ }).click();
    await expect(
      list(page)
        .getByRole('listitem')
        .nth(COUNT - 1),
    ).toContainText(roleOf(COUNT));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await list(page).getByRole('searchbox').fill('kiruna');
    await expect(list(page).getByRole('listitem')).toHaveCount(1);
    await list(page)
      .getByRole('button', { name: roleOf(31) })
      .click();
    await expect(details(page)).toContainText('What role 31 was about.');
    await expect(board(page).getByRole('tab', { name: roleOf(31) })).toBeInViewport();
  });
}
