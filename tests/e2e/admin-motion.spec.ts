import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();

test.use({ storageState: SESSION_FILE });

async function openNewPost(page: Page) {
  await page.goto('/content/news');
  await page.getByRole('button', { name: 'New news post' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('E2E motion gjpqy');
}

test.afterEach(async () => {
  const { error } = await db.from('content_items').delete().eq('draft->>title', 'E2E motion gjpqy');
  if (error) throw error;
});

/** The names of all animations that start while the editor for a new post opens. */
async function animationsWhileOpening(page: Page) {
  await page.addInitScript(() => {
    const started: string[] = [];
    document.addEventListener('animationstart', (event) => started.push(event.animationName));
    document.addEventListener('transitionrun', (event) => started.push(event.propertyName));
    Object.assign(window, { started });
  });
  await openNewPost(page);
  await page.getByRole('textbox', { name: 'Title' }).hover();
  await page.getByRole('button', { name: 'Insert ▾' }).click();
  await expect(page.getByRole('button', { name: 'Gallery' })).toBeVisible();
  return page.evaluate(() => (window as unknown as { started: string[] }).started);
}

test('what opens in the admin moves in quickly', async ({ page }) => {
  expect(await animationsWhileOpening(page)).toEqual(expect.arrayContaining(['admin-rise']));
});

test('a line shows where the title and the text are, and one line needs no scrollbar', async ({ page }) => {
  await openNewPost(page);
  const title = page.getByRole('textbox', { name: 'Title' });
  for (const field of [title, page.getByRole('textbox', { name: 'Article text' })]) {
    await expect(field).toHaveCSS('border-top-width', '1px');
    await expect(field).toHaveCSS('border-top-style', 'solid');
  }
  expect(await title.evaluate((field) => field.scrollHeight - field.clientHeight)).toBeLessThanOrEqual(0);
  await expect(title).toHaveCSS('scrollbar-width', 'none');
});

test.describe('with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('nothing moves in the admin', async ({ page }) => {
    expect(await animationsWhileOpening(page)).toEqual([]);
  });
});
