import { expect, test, type Page } from './fixtures';

test.use({ baseURL: 'http://127.0.0.1:3111' });

const menuLink = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });

/** Holds back the content of the next page, so that the moment in between can be looked at. */
async function holdBackPages(page: Page) {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/contact?_rsc=*', async (route) => {
    await released;
    await route.continue();
  });
  return () => release();
}

test('the page fades as soon as a link is pressed, and the next one comes in', async ({ page }) => {
  const release = await holdBackPages(page);
  await page.goto('/about');
  await menuLink(page, 'Contact').click();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-leaving', '');
  release();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(html).not.toHaveAttribute('data-leaving');
  await expect(page.locator('.page')).toHaveCSS('opacity', '1');
});

test('a link to a place on the same page does not fade it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Scroll to explore' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-leaving');
});
