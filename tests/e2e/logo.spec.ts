import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
/** Five places with the logo, and the photo of the large processor. */
const IMAGES_WITH_LOGO = 6;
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
    await page.getByRole('button', { name: 'Save logo' }).click();
    await expect(page.getByText('Saved.')).toBeVisible();
    await visitor.goto(`${PUBLIC}/experiences`);
  };
  try {
    await page.goto('/logo');
    const field = page.getByRole('group', { name: 'Logo', exact: true });
    const previews = page.getByRole('group', { name: 'How the logo looks' });
    await expect(field).toContainText('The letters FAH');
    await field.locator('input[type=file]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG });
    await expect(previews.locator('img')).toHaveCount(IMAGES_WITH_LOGO);
    await save();
    await expect(home.locator('img')).toBeVisible();
    await expect(processor.locator('img')).toBeVisible();
    const tab = visitor.locator('link[rel="icon"]');
    await expect(tab).toHaveAttribute('href', /^\/api\/tab-logo\?/);
    const typeOfTab = await tab.evaluate(async (link: HTMLLinkElement) =>
      (await fetch(link.href)).headers.get('content-type'),
    );
    expect(typeOfTab).toBe('image/png');

    await page.getByLabel('Draw it in the colour of the text').check();
    await save();
    await expect(home.locator('span')).toHaveCSS('mask-image', /^url\(".+"\)$/);
    await expect(home.locator('img')).toHaveCount(0);

    const widthOf = async (place: typeof home) => (await place.locator('span').last().boundingBox())!.width;
    const mark = processor.locator('span').first();
    const [headerBefore, markBefore] = [await widthOf(home), (await mark.boundingBox())!];
    await page.getByLabel('Size at the top of the page').fill('140');
    await page.getByLabel('Size on the processors').fill('50');
    await page.getByLabel(/^Sideways on the processors/).fill('20');
    await save();
    expect(await widthOf(home)).toBeCloseTo(headerBefore * 1.4, 0);
    const markAfter = (await mark.boundingBox())!;
    expect(markAfter.width).toBeCloseTo(markBefore.width / 2, 0);
    const middleOf = ({ x, width }: typeof markAfter) => x + width / 2;
    expect(middleOf(markAfter)).toBeGreaterThan(middleOf(markBefore) + 5);
    await page.getByRole('button', { name: 'Use the normal size and position' }).click();
    await expect(page.getByLabel('Size on the processors')).toHaveValue('100');

    await field.getByRole('button', { name: 'Use the letters FAH again' }).click();
    await expect(previews.locator('svg')).toHaveCount(4);
    await save();
    await expect(home.locator('svg')).toBeVisible();
    await expect(processor.locator('svg')).toBeVisible();
  } finally {
    await db.from('site_settings').update({ value: before!.value }).eq('name', 'site');
    await visitor.context().close();
  }
});
