import { expect, test } from './fixtures';

test.use({ baseURL: 'http://127.0.0.1:3111' });

for (const path of ['/nope', '/news/nope', '/projects/nope', '/journey/nope']) {
  test(`${path} says that nothing is there, inside one header and footer`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Nothing is connected here');
    await expect(page.getByRole('banner')).toHaveCount(1);
    await expect(page.getByRole('contentinfo')).toHaveCount(1);
  });
}
