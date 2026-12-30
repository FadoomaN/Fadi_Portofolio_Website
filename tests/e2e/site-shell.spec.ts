import { devices } from '@playwright/test';
import { expect, test, type Page } from './fixtures';

const PUBLIC = 'http://127.0.0.1:3111';
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

test.use({ baseURL: PUBLIC });

/** Answers in place of the admin's address, so the test can see that the browser went there. */
async function watchAdminAddress(page: Page) {
  const visits: string[] = [];
  await page.route('https://admin.fadialhazim.com/**', (route) => {
    visits.push(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: '<h1>Sign in</h1>' });
  });
  return visits;
}

const brand = (page: Page) => page.getByRole('link', { name: 'Fadi Al Hazim, home' });
const signIn = (page: Page) => page.getByRole('heading', { name: 'Sign in' });
/** Before the script of the page runs, a press on FAH is an ordinary link and is not counted. */
const untilPressesCount = (press: () => Promise<void>) => expect(press).toPass({ intervals: [0] });
const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);

test('three quick presses on FAH lead to the admin, also when the first one changes page', async ({ page }) => {
  const visits = await watchAdminAddress(page);
  await untilPressesCount(async () => {
    await page.goto('/about');
    await brand(page).click();
    await page.waitForURL(`${PUBLIC}/`);
    await brand(page).click();
    await brand(page).click();
    await expect(signIn(page)).toBeVisible({ timeout: 2_000 });
  });
  expect(visits).toEqual(['https://admin.fadialhazim.com/']);
});

test('slow presses on FAH only lead home', async ({ page }) => {
  const visits = await watchAdminAddress(page);
  await page.goto('/about');
  for (let press = 0; press < 3; press += 1) {
    await brand(page).click();
    await page.waitForTimeout(1_100);
  }
  await expect(page).toHaveURL(`${PUBLIC}/`);
  expect(visits).toEqual([]);
});

test('the website is dark until the visitor chooses, and remembers the choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/about');
  expect(await theme(page)).toBe('dark');
  await page.getByRole('button', { name: 'Switch between light and dark' }).click();
  expect(await theme(page)).toBe('light');
  await page.goto('/contact');
  expect(await theme(page)).toBe('light');
});

test('the search button has room for its keys on one line', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const path of ['/', '/about', '/journey', '/projects', '/experiences', '/contact']) {
    await page.goto(path);
    const button = await page.getByRole('button', { name: 'Search', exact: true }).boundingBox();
    const keys = await page.getByText('Ctrl K', { exact: true }).boundingBox();
    expect(keys!.height, path).toBeLessThan(24);
    expect(keys!.x + keys!.width, path).toBeLessThan(button!.x + button!.width);
  }
});

test('the search opens with the keyboard and leads to a page', async ({ page }) => {
  await page.goto('/about');
  const search = page.getByRole('combobox', { name: 'Search the site' });
  // The page can be shown a moment before its script listens for the keys.
  await expect(async () => {
    await page.keyboard.press('Control+k');
    await expect(search).toBeFocused({ timeout: 1_000 });
  }).toPass();
  await search.fill('contact');
  await expect(page.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${PUBLIC}/contact`);
  await expect(search).toBeHidden();
});

test('the search still offers the pages when the rest cannot be loaded', async ({ page }) => {
  await page.route('**/api/search', (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto('/about');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Only the pages are listed');
  await expect(page.getByRole('option', { name: 'Projects' })).toBeVisible();
});

test('a title that is one long word stays inside the search', async ({ page }) => {
  const entry = { title: 'x'.repeat(120), kind: 'Project', path: '/projects' };
  await page.route('**/api/search', (route) => route.fulfill({ json: { entries: [entry] } }));
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/about');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('combobox').fill('xxx');
  const results = page.getByRole('listbox');
  await expect(results.getByRole('option')).toHaveCount(1);
  expect(await results.evaluate((list) => list.scrollWidth - list.clientWidth)).toBe(0);
});

test('the first Tab offers to skip to the content', async ({ page }) => {
  await page.goto('/about');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('#content')).toBeFocused();
});

test.describe('on a phone', () => {
  test.use({ ...PHONE, userAgent: devices['Pixel 7'].userAgent });

  test('three quick taps on FAH lead to the admin', async ({ page }) => {
    const visits = await watchAdminAddress(page);
    await untilPressesCount(async () => {
      await page.goto('/');
      for (let tap = 0; tap < 3; tap += 1) await brand(page).tap();
      await expect(signIn(page)).toBeVisible({ timeout: 2_000 });
    });
    expect(visits).toHaveLength(1);
  });

  test('the menu opens, marks the page, and closes with Escape and after a choice', async ({ page }) => {
    await page.goto('/about');
    const navigation = page.getByRole('navigation', { name: 'Main' });
    const button = page.getByRole('button', { name: 'Open navigation' });
    await expect(navigation).toBeHidden();
    await button.tap();
    await expect(navigation.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');
    await page.keyboard.press('Escape');
    await expect(navigation).toBeHidden();
    await expect(button).toBeFocused();
    await button.tap();
    await navigation.getByRole('link', { name: 'Contact' }).tap();
    await expect(page).toHaveURL(`${PUBLIC}/contact`);
    await expect(navigation).toBeHidden();
  });
});
