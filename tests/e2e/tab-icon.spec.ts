import { expect, test } from './fixtures';

const ADDRESSES = { 'the website': 'http://127.0.0.1:3111/', 'the sign-in of the admin': '/login' };

for (const [name, address] of Object.entries(ADDRESSES)) {
  test(`the browser tab shows the logo on ${name}`, async ({ page }) => {
    await page.goto(address);
    const icon = page.locator('link[rel="icon"]');
    await expect(icon).toHaveAttribute('href', /^\/favicon\.ico/);
    const type = await icon.evaluate(async (link: HTMLLinkElement) => {
      const answer = await fetch(link.href);
      return answer.headers.get('content-type');
    });
    expect(type).toBe('image/x-icon');
  });
}
