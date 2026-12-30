import type { Locator } from '@playwright/test';
import { expect, test, type Page } from './fixtures';
import { serviceClient } from './owner';

test.use({ baseURL: 'http://127.0.0.1:3111' });

const INTERESTS = ['Fitness', 'Health', 'Nutrition', 'Business', 'Software', 'Gaming'];

const game = (page: Page) => page.getByRole('dialog', { name: 'Signal memory' });
const board = (page: Page) => page.getByRole('region', { name: 'Interests' });
const processor = (page: Page) => page.getByRole('button', { name: 'Pulse all circuits' });

/** Presses every interest, and then the processor. */
async function switchAllOn(page: Page, press: (button: Locator) => Promise<void>) {
  for (const name of INTERESTS) await press(board(page).getByRole('button', { name }));
  await press(processor(page));
}

/** Again if the page was not ready to listen the first time. */
const typeSignal = (page: Page) =>
  expect(async () => {
    await page.keyboard.type('signal');
    await expect(game(page)).toBeVisible({ timeout: 500 });
  }).toPass();

test('an interest shows its text and where to read more', async ({ page }) => {
  await page.goto('/');
  const software = board(page).getByRole('button', { name: 'Software' });
  await software.click();
  await expect(software).toHaveAttribute('aria-pressed', 'true');
  await expect(board(page)).toContainText('Malmö University');
  await board(page).getByRole('link').click();
  await expect(page).toHaveURL(/\/about$/);
});

test('the clock switches to binary and back', async ({ page }) => {
  await page.goto('/');
  const clock = page.getByRole('button', { name: 'show it in binary' });
  await expect(clock).toHaveText(/^\d\d:\d\d:\d\d CES?T$/);
  await clock.click();
  await expect(clock).toHaveText('');
  await clock.click();
  await expect(clock).toHaveText(/^\d\d:\d\d:\d\d/);
});

test('the processor alone does not open the game, and typing "signal" does on any page', async ({ page }) => {
  await page.goto('/');
  await processor(page).click();
  await expect(game(page)).toBeHidden();
  await page.goto('/about');
  await typeSignal(page);
  await page.keyboard.press('Escape');
  await expect(game(page)).toBeHidden();
});

test('a round of the game is played with the keys', async ({ page }) => {
  await page.goto('/');
  await typeSignal(page);
  await page.evaluate(() => (Math.random = () => 0.6));
  await game(page).getByRole('button', { name: 'Start game' }).press('Enter');
  await expect(game(page).getByRole('status')).toHaveText('Your turn · 0 / 1');
  await page.keyboard.press('3');
  await expect(game(page).getByRole('status')).toHaveText('Your turn · 0 / 2', { timeout: 10_000 });
  await page.keyboard.press('1');
  await expect(game(page).getByRole('status')).toHaveText('Score 1');
  await expect(game(page)).toContainText('Best 1');
});

test('news is listed, and a pinned item comes first and only once', async ({ page }) => {
  const db = serviceClient();
  const slug = 'e2e-home-news';
  const pin = async (pinned: unknown[]) => {
    const { error } = await db
      .from('site_settings')
      .update({ value: { now: pinned.length ? 'E2E soldering' : '', pinned, sections: [] } })
      .eq('name', 'home');
    expect(error).toBeNull();
  };
  const published = await db
    .from('manual_news')
    .insert({ title: 'E2E home news', slug, summary: 'A short note.', body: '', published_at: '2020-01-01T12:00:00Z' })
    .select('id')
    .single();
  expect(published.error).toBeNull();
  const { id } = published.data!;
  try {
    const event = { kind: 'news', item_id: id, event: 'published', happened_at: '2020-01-01T12:00:00Z' };
    expect((await db.from('content_events').insert(event)).error).toBeNull();
    await pin([{ kind: 'news', id }]);
    await page.goto('/');
    const news = page.getByRole('region', { name: 'News & updates' });
    await expect(news).toContainText('E2E soldering');
    await expect(news.getByRole('article').first()).toContainText('E2E home news');
    await expect(news.getByRole('article').first()).toContainText('Pinned');
    await expect(news.getByRole('link', { name: 'E2E home news' })).toHaveCount(1);
    await news.getByRole('link', { name: 'E2E home news' }).click();
    await expect(page).toHaveURL(new RegExp(`/news/${slug}$`));
  } finally {
    await pin([]);
    await db.from('content_events').delete().eq('item_id', id);
    await db.from('manual_news').delete().eq('id', id);
  }
});

test('the owner can change the picture and hide a section', async ({ page }) => {
  const db = serviceClient();
  const save = (value: object) => db.from('site_settings').update({ value }).eq('name', 'home');
  const image = { src: '/fadi-gray-suit.jpg', alt: 'A chosen picture', focalX: 20, focalY: 70 };
  try {
    const sections = [{ name: 'interests', visible: false }];
    expect((await save({ now: '', pinned: [], sections, image })).error).toBeNull();
    await page.goto('/');
    await expect(page.getByRole('img', { name: 'A chosen picture' })).toHaveCSS('object-position', '20% 70%');
    // The processor stays beside it.
    await expect(page.locator('section[aria-labelledby="hero-name"] img[alt=""]')).toBeVisible();
    await expect(board(page)).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'News & updates' })).toBeVisible();
  } finally {
    await save({ now: '', pinned: [], sections: [], image: null });
  }
  await page.goto('/');
  await expect(board(page)).toBeVisible();
});

test('the owner can give an interest another name', async ({ page }) => {
  const db = serviceClient();
  const pages = () => db.from('site_settings');
  const { data } = await pages().select('value').eq('name', 'pages').single();
  try {
    const home = { gamingName: 'Photography', gaming: 'I take pictures.', softwareName: 'W'.repeat(16) };
    expect((await pages().update({ value: { home } }).eq('name', 'pages')).error).toBeNull();
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    await board(page).getByRole('button', { name: 'Photography' }).click();
    await expect(board(page)).toContainText('I take pictures.');
    await expect(board(page).getByRole('button', { name: 'Gaming' })).toHaveCount(0);
    const longName = await board(page).getByText('W'.repeat(16)).boundingBox();
    expect(longName!.x + longName!.width).toBeLessThanOrEqual(320);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  } finally {
    await pages().update({ value: data?.value }).eq('name', 'pages');
  }
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('all six interests and then the processor open the game', async ({ page }) => {
    await page.goto('/');
    await switchAllOn(page, (button) => button.tap());
    await expect(game(page)).toBeVisible();
    await game(page).getByRole('button', { name: 'Close' }).tap();
    await expect(game(page)).toBeHidden();
  });
});

/** Where the face ends in the test picture, as parts of its width and height. */
const FACE = { right: 0.63, chin: 0.42 };

test('the words leave the face in the chosen picture free', async ({ page }) => {
  const db = serviceClient();
  const save = (value: object) => db.from('site_settings').update({ value }).eq('name', 'home');
  const image = { src: '/fadi-gray-suit.jpg', alt: 'A chosen picture', focalX: 50, focalY: 0 };
  try {
    expect((await save({ now: '', pinned: [], sections: [], image })).error).toBeNull();
    for (const [width, height] of [
      [2560, 1300],
      [1500, 844],
      [1024, 768],
      [1366, 680],
      [768, 1024],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      const place = (await page.getByRole('img', { name: 'A chosen picture' }).boundingBox())!;
      const name = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
      // The picture is square and fills its place.
      const size = Math.max(place.width, place.height);
      const faceRight = place.x + (place.width - size) / 2 + size * FACE.right;
      const isBeside = name.x > faceRight;
      const isBelow = name.y > place.y + size * FACE.chin;
      expect(isBeside || isBelow, `${width} by ${height}`).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  } finally {
    await save({ now: '', pinned: [], sections: [], image: null });
  }
});
