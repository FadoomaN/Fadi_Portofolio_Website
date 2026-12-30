// @vitest-environment node
import sharp from 'sharp';
import { describe, expect, test } from 'vitest';
import { readImage } from '@/lib/server/image-file';

const canvas = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#336699' } });
const file = (data: Buffer | string, type = 'image/png') =>
  new File([typeof data === 'string' ? data : new Uint8Array(data)], 'picture', { type });

describe('an uploaded image', () => {
  test('without hidden details is stored unchanged', async () => {
    const data = await canvas(4, 2).png().toBuffer();
    expect(await readImage(file(data))).toMatchObject({
      data,
      type: 'image/png',
      extension: 'png',
      width: 4,
      height: 2,
    });
  });

  test('loses the location and is turned the right way up', async () => {
    const data = await canvas(40, 20)
      .jpeg()
      .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '59/1 19/1 0/1' } })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    expect((await sharp(data).metadata()).exif).toBeDefined();
    const image = await readImage(file(data, 'image/jpeg'));
    expect(image).toMatchObject({ width: 20, height: 40 });
    const { exif, orientation } = await sharp(image.data).metadata();
    expect([exif, orientation]).toEqual([undefined, undefined]);
  });

  test('is made smaller when it is very large', async () => {
    const image = await readImage(file(await canvas(5000, 100).png().toBuffer()));
    expect(image).toMatchObject({ width: 3840, height: 77 });
  });

  test('keeps its animation', async () => {
    const frames = Buffer.concat([Buffer.alloc(12, 0), Buffer.alloc(12, 255)]);
    const data = await sharp(frames, { raw: { width: 2, height: 4, channels: 3, pageHeight: 2 } })
      .gif({ delay: [100, 100] })
      .toBuffer();
    expect(await readImage(file(data, 'image/gif'))).toMatchObject({ data, type: 'image/gif', width: 2, height: 2 });
  });

  test('gets its type from its content, not from what the browser says', async () => {
    const data = await canvas(1, 1).webp().toBuffer();
    expect(await readImage(file(data, 'image/png'))).toMatchObject({ type: 'image/webp', extension: 'webp' });
  });

  test.each([
    ['a drawing with a script', '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>', 'Upload a JPEG'],
    ['a page named as a picture', '<!doctype html>', 'Upload a JPEG'],
    ['a damaged picture', '\x89PNG\r\n\x1a\nnot really', 'damaged'],
    ['an empty file', '', '8 MB'],
  ])('is refused when it is %s', async (_, content, message) => {
    await expect(readImage(file(Buffer.from(content, 'latin1')))).rejects.toThrow(message);
  });
});
