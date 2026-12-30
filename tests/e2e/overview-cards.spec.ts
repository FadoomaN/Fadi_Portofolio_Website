import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from './fixtures';
import { serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const mark = randomUUID().slice(0, 8);
const ITEMS = 40;
const WIDEST_CARD = 480;
const OVERVIEWS = [
  { destination: 'projects', path: '/projects' },
  { destination: 'journey', path: '/journey' },
];

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeAll(async () => {
  const threads = OVERVIEWS.flatMap(({ destination }) =>
    Array.from({ length: ITEMS }, (_, index) => ({
      title: `Card ${mark} number ${index}`,
      slug: `card-${mark}-${destination}-${index}`,
      destination,
      description: 'A long description that goes on. '.repeat(12),
      // The first is a small square icon, the second a wide picture.
      cover_media_reference: ['/icon.png', '/banner.png'][index] ?? null,
      status: 'published',
    })),
  );
  const { error } = await serviceClient().from('threads').insert(threads);
  if (error) throw error;
});

test.afterAll(async () => {
  const { error } = await serviceClient().from('threads').delete().like('slug', `card-${mark}-%`);
  if (error) throw error;
});

const cardsOn = (page: Page) => page.getByRole('article').filter({ hasText: `Card ${mark}` });

for (const { destination, path } of OVERVIEWS) {
  test(`${path} shows forty items as cards of medium size`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(PUBLIC + path);
    const cards = cardsOn(page);
    await expect(cards).toHaveCount(ITEMS);
    const size = await cards.first().boundingBox();
    expect(size!.width).toBeLessThan(WIDEST_CARD);
    expect(size!.height).toBeLessThan(WIDEST_CARD);

    // A press beside the title opens the item too.
    await cards.last().click({ position: { x: 20, y: 20 } });
    await expect(page).toHaveURL(new RegExp(`${path}/card-${mark}-${destination}-`));
  });

  test(`${path} fits a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(PUBLIC + path);
    await expect(cardsOn(page)).toHaveCount(ITEMS);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
}

test('a small picture is shown whole and never enlarged, and a wide one fills the card', async ({ page }) => {
  const icon = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96"/></svg>';
  const banner = icon.replace('width="96" height="96"><rect', 'width="1600" height="900"><rect');
  await page.route('**/icon.png', (route) => route.fulfill({ contentType: 'image/svg+xml', body: icon }));
  await page.route('**/banner.png', (route) => route.fulfill({ contentType: 'image/svg+xml', body: banner }));
  await page.goto(`${PUBLIC}/projects`);
  const small = page.locator('img[src="/icon.png"]');
  const wide = page.locator('img[src="/banner.png"]');
  // The cards were created at the same moment, so they can come in any order. A picture far down loads when it is near.
  await small.scrollIntoViewIfNeeded();
  await expect(small).toHaveCSS('object-fit', 'scale-down');
  await wide.scrollIntoViewIfNeeded();
  await expect(wide).toHaveCSS('object-fit', 'cover');
});
