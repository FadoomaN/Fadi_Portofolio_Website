import { expect, test } from './fixtures';

test.use({ baseURL: 'http://127.0.0.1:3111', contextOptions: { reducedMotion: 'reduce' } });

for (const path of ['/', '/about', '/journey', '/projects', '/experiences', '/news', '/contact']) {
  test(`nothing moves on ${path} for visitors who asked for less motion`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // This also lists the animations of ::before and ::after.
    const moving = await page.evaluate(() =>
      document.getAnimations().map((animation) => (animation as CSSAnimation).animationName ?? 'transition'),
    );
    expect(moving).toEqual([]);
  });
}
