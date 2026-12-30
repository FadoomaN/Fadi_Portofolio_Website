import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();
const NAME = 'e2e-crop';

test.use({ storageState: SESSION_FILE });

async function clean() {
  await db.from('content_items').delete().like('draft->>title', 'E2E crop%');
  const { data } = await db.from('media_assets').select('path').like('name', `${NAME}%`);
  if (data?.length) await db.storage.from('media').remove(data.map(({ path }) => path));
  const { error } = await db.from('media_assets').delete().like('name', `${NAME}%`);
  if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

/** Red to the left and blue to the right, so that a turn and a crop can be told from the colours. */
async function twoColours() {
  const half = (background: string) =>
    sharp({ create: { width: 200, height: 200, channels: 3, background } })
      .png()
      .toBuffer();
  return sharp({ create: { width: 400, height: 200, channels: 3, background: '#0000ff' } })
    .composite([{ input: await half('#ff0000'), left: 0, top: 0 }])
    .png()
    .toBuffer();
}

async function colourAt(picture: Buffer, left: number, top: number) {
  const pixel = await sharp(picture).extract({ left, top, width: 1, height: 1 }).removeAlpha().raw().toBuffer();
  const [red, , blue] = pixel;
  return red > blue ? 'red' : 'blue';
}

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Crop and rotate' });
const details = (page: Page) => page.getByRole('complementary', { name: 'Image details' });

const fileOf = (buffer: Buffer) => ({ name: `${NAME}.png`, mimeType: 'image/png', buffer });

async function addPicture(page: Page, picture?: Buffer) {
  await page.goto('/media');
  await page.getByLabel('Images to upload').setInputFiles(fileOf(picture ?? (await twoColours())));
  await expect(page.getByText('Image added.')).toBeVisible();
  await page
    .getByRole('button', { name: new RegExp(NAME) })
    .first()
    .click();
  await expect(details(page)).toBeVisible();
}

async function openTool(page: Page) {
  await details(page).getByRole('button', { name: 'Crop and rotate' }).click();
  await expect(dialog(page).getByRole('button', { name: /^Frame/ })).toBeVisible();
}

/** Stores the picture and opens the new copy, which stands first in the library. */
async function storedCopy(page: Page) {
  await dialog(page).getByRole('button', { name: 'Use this picture' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await page.getByRole('button', { name: `${NAME}, adjusted` }).click();
  const src = await details(page).locator('img').getAttribute('src');
  const picture = Buffer.from(await (await fetch(src!)).arrayBuffer());
  const { width, height } = await sharp(picture).metadata();
  return { picture, width, height };
}

test('a picture is turned, and the original stays', async ({ page }) => {
  await addPicture(page);
  const original = await details(page).locator('img').getAttribute('src');
  await openTool(page);
  await expect(dialog(page).getByRole('button', { name: 'Use this picture' })).toBeDisabled();
  await dialog(page).getByRole('button', { name: 'Turn right' }).click();
  const { picture, width, height } = await storedCopy(page);
  expect([width, height]).toEqual([200, 400]);
  expect(await colourAt(picture, 100, 50)).toBe('red');
  expect(await colourAt(picture, 100, 350)).toBe('blue');
  expect((await fetch(original!)).ok).toBe(true);
});

test('a browser that cannot write WebP stores a photo as JPEG, and keeps transparency as PNG', async ({ page }) => {
  await page.addInitScript(() => {
    const write = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (done, type, quality) {
      write.call(this, done, type === 'image/webp' ? 'image/png' : type, quality);
    };
  });
  const transparent = await sharp({ create: { width: 40, height: 20, channels: 4, background: '#ff000080' } })
    .png()
    .toBuffer();
  for (const [file, name] of [
    [await twoColours(), 'adjusted.jpeg'],
    [transparent, 'adjusted.png'],
  ] as const) {
    await clean();
    await addPicture(page, file);
    await openTool(page);
    await dialog(page).getByRole('button', { name: 'Turn right' }).click();
    await storedCopy(page);
    await expect(details(page).getByLabel(/^Name/)).toHaveValue(`${NAME}, ${name}`);
  }
});

test('a shape is moved with the keyboard and keeps the pixels inside it', async ({ page }) => {
  await addPicture(page);
  await openTool(page);
  await dialog(page).getByLabel('Shape').selectOption('Square');
  const frame = dialog(page).getByRole('button', { name: /^Frame/ });
  await frame.focus();
  for (let step = 0; step < 30; step += 1) await page.keyboard.press('ArrowRight');
  const { picture, width, height } = await storedCopy(page);
  expect([width, height]).toEqual([200, 200]);
  expect(await colourAt(picture, 5, 100)).toBe('blue');
});

test('an enlarged picture moves behind a frame that covers everything', async ({ page }) => {
  await addPicture(page);
  await openTool(page);
  await dialog(page).getByLabel('Zoom').fill('200');
  await dialog(page)
    .getByRole('button', { name: /^Frame/ })
    .focus();
  for (let step = 0; step < 50; step += 1) await page.keyboard.press('ArrowLeft');
  const { picture, width, height } = await storedCopy(page);
  expect([width, height]).toEqual([200, 100]);
  expect(await colourAt(picture, 5, 50)).toBe('blue');
});

test('a corner and the picture are dragged on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await addPicture(page);
  await openTool(page);
  const overflow = await dialog(page).evaluate((box) => box.scrollWidth - box.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  const stageNow = async () => {
    await dialog(page).locator('.crop-stage').scrollIntoViewIfNeeded();
    return (await dialog(page).locator('.crop-stage').boundingBox())!;
  };
  let stage = await stageNow();
  const corner = (await dialog(page)
    .getByRole('button', { name: /^Corner at the bottom right/ })
    .boundingBox())!;
  await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
  await page.mouse.down();
  await page.mouse.move(corner.x + corner.width / 2 - stage.width / 2, corner.y + corner.height / 2);
  await page.mouse.up();

  await dialog(page).getByLabel('Zoom').fill('200');
  // The dialog can have scrolled to reach the slider.
  stage = await stageNow();
  const middle = stage.y + stage.height / 2;
  await page.mouse.move(stage.x + stage.width * 0.9, middle);
  await page.mouse.down();
  await page.mouse.move(stage.x + stage.width * 0.4, middle, { steps: 4 });
  await page.mouse.up();

  const { picture, width, height } = await storedCopy(page);
  expect(Math.abs(width! - 100)).toBeLessThanOrEqual(2);
  expect(height).toBe(100);
  expect(await colourAt(picture, 95, 50)).toBe('blue');
});

test('a picture that cannot be stored keeps the tool open with the reason', async ({ page }) => {
  await addPicture(page);
  await openTool(page);
  await dialog(page).getByLabel('Straighten').fill('10');
  await page.route('**/api/admin/media*', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 503, json: { error: 'The storage is resting.' } })
      : route.fallback(),
  );
  await dialog(page).getByRole('button', { name: 'Use this picture' }).click();
  await expect(dialog(page).getByRole('alert')).toContainText('The storage is resting.');
  await expect(dialog(page).getByLabel('Straighten')).toHaveValue('10');
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog(page)).toHaveCount(0);
});

test('a gallery takes the adjusted picture and keeps its words', async ({ page }) => {
  await page.goto('/content/news');
  await page.getByRole('button', { name: 'New news post' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E crop');
  await page.getByRole('textbox', { name: 'Article text' }).click();
  await page.getByRole('button', { name: 'Insert ▾' }).click();
  await page.getByRole('button', { name: 'Gallery', exact: true }).click();
  await page.getByLabel('Upload images').setInputFiles(fileOf(await twoColours()));
  await page.getByLabel('Caption', { exact: true }).fill('Two colours');
  await page.getByLabel('Description for screen readers').last().fill(NAME);

  const inGallery = page.locator('.gallery-images img');
  const before = await inGallery.getAttribute('src');
  await page.getByRole('button', { name: 'Crop and rotate image 1' }).click();
  await dialog(page).getByRole('button', { name: 'Turn left' }).click();
  await dialog(page).getByRole('button', { name: 'Use this picture' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(inGallery).not.toHaveAttribute('src', before!);
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('Two colours');
  await expect(page.getByText('All changes saved')).toBeVisible();
  const adjusted = await inGallery.getAttribute('src');
  await page.reload();
  await expect(inGallery).toHaveAttribute('src', adjusted!);
});
