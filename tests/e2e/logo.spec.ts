import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const db = serviceClient();

test.use({ storageState: SESSION_FILE });

test('the owner changes the logo, draws it in the colour of the text, and goes back to the letters', async ({
  page,
  browser,
}) => {
  const { data: before } = await db.from('site_settings').select('value').eq('name', 'site').single();
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  const home = visitor.getByRole('banner').getByRole('link', { name: 'Fadi Al Hazim, home' });
  const processor = visitor.locator('main [class*="die"]').first();
  const save = async () => {
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.getByText('Saved.')).toBeVisible();
    await visitor.goto(`${PUBLIC}/experiences`);
  };
  try {
    await page.goto('/website');
    const field = page.getByRole('group', { name: 'Logo', exact: true });
    const previews = page.getByRole('group', { name: 'How the logo looks' });
    await expect(field).toContainText('The letters FAH');
    await field.locator('input[type=file]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG });
    await expect(previews.locator('img')).toHaveCount(3);
    await save();
    await expect(home.locator('img')).toBeVisible();
    await expect(processor.locator('img')).toBeVisible();

    await page.getByLabel('Draw it in the colour of the text').check();
    await save();
    await expect(home.locator('span')).toHaveCSS('mask-image', /^url\(".+"\)$/);
    await expect(home.locator('img')).toHaveCount(0);

    await field.getByRole('button', { name: 'Use the letters FAH again' }).click();
    await expect(previews.locator('svg')).toHaveCount(3);
    await save();
    await expect(home.locator('svg')).toBeVisible();
    await expect(processor.locator('svg')).toBeVisible();
  } finally {
    await db.from('site_settings').update({ value: before!.value }).eq('name', 'site');
    await visitor.context().close();
  }
});
