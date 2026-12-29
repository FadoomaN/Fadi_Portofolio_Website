import { expect, test } from './fixtures';

const pages = ['/', '/about', '/journey', '/projects', '/experiences', '/contact', '/login'];
const widths = [320, 390, 768, 1440, 2560];

test.use({ baseURL: 'http://127.0.0.1:3111' });

for (const path of pages) {
  test(`${path} loads and fits every width`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });
}

test('an unknown address returns 404', async ({ page }) => {
  expect((await page.goto('/no-such-page'))?.status()).toBe(404);
});

test('admin sections are not served on the public address', async ({ page }) => {
  for (const path of ['/profile', '/news', '/threads', '/career', '/security']) {
    expect((await page.goto(path))?.status(), path).toBe(404);
  }
});

test('with reduced motion the home page opens without its intro', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('.intro')).toBeHidden({ timeout: 1_000 });
  expect(await page.locator('.home-hero').evaluate((hero) => getComputedStyle(hero).animationDelay)).toBe('0s');
});
