import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();

test.use({ storageState: SESSION_FILE });

async function clean() {
  for (const { error } of [
    await db.from('content_items').delete().like('draft->>title', 'E2E quick%'),
    await db.from('manual_news').delete().like('title', 'E2E quick%'),
  ])
    if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

test('a quick post survives a closed browser and is published from a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Quick post' }).click();
  const publish = page.getByRole('button', { name: 'Publish now' });
  await expect(publish).toBeDisabled();
  await page.getByLabel('Title').fill('E2E quick news');
  await page.getByLabel('Text').fill('First line\n\nSecond line');

  await page.reload();
  await expect(page.getByLabel('Title')).toHaveValue('E2E quick news');
  await publish.click();
  await expect(page.getByRole('link', { name: 'See it on the website' })).toHaveAttribute(
    'href',
    'https://fadialhazim.com/news/e2e-quick-news',
  );
  await expect(page.getByLabel('Title')).toHaveValue('');

  await page.getByLabel('Title').fill('E2E quick news');
  await page.getByLabel('Text').fill('Again');
  await publish.click();
  await expect(page.getByText('Another post has almost the same title')).toBeVisible();
  await page.getByRole('button', { name: 'Continue in the editor' }).click();
  await expect(page.getByRole('textbox', { name: 'Article text' })).toHaveText('Again');

  await page.goto('/content/quick');
  await expect(page.getByLabel('Title')).toHaveValue('');
});

test('a dev log starts with the headings of its kind', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dev log' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E quick log');
  await page.getByRole('button', { name: 'A failure' }).click();
  const text = page.getByRole('textbox', { name: 'Article text' });
  await expect(text.getByRole('heading')).toHaveText([
    'What happened',
    'Why it happened',
    'How I fixed it',
    'What I learned',
  ]);
  await expect(page.getByLabel('Tag')).toHaveValue('Failure');
  await expect(page.getByRole('button', { name: 'A failure' })).toHaveCount(0);
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.reload();
  await expect(text.getByRole('heading')).toHaveCount(4);
});
