// @vitest-environment node
import sharp from 'sharp';
import { describe, expect, test } from 'vitest';
import { drawTabLogo } from '@/lib/server/tab-logo';

/** A wide bar in one colour, with empty space around it. */
const logoIn = (colour: string) =>
  sharp({ create: { width: 200, height: 100, channels: 4, background: '#0000' } })
    .composite([{ input: { create: { width: 120, height: 60, channels: 4, background: colour } }, left: 40, top: 20 }])
    .png()
    .toBuffer();

async function draw(colour: string, followsTheme = false) {
  const { data, info } = await sharp(await drawTabLogo(await logoIn(colour), followsTheme))
    .raw()
    .toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
  return { size: [info.width, info.height], corner: at(0, 0), tile: at(48, 8), logo: at(48, 48) };
}

describe('the logo in the browser tab', () => {
  test('is square, with see-through corners', async () => {
    const { size, corner } = await draw('#ff0000');
    expect(size).toEqual([96, 96]);
    expect(corner[3]).toBe(0);
  });

  test('has a dark tile, and a light one behind a dark logo', async () => {
    expect(await draw('#ffffff')).toMatchObject({ tile: [7, 10, 13, 255], logo: [255, 255, 255, 255] });
    expect(await draw('#000000')).toMatchObject({ tile: [250, 251, 252, 255], logo: [0, 0, 0, 255] });
  });

  test('is white when the logo follows the colour of the text', async () => {
    expect(await draw('#000000', true)).toMatchObject({ tile: [7, 10, 13, 255], logo: [255, 255, 255, 255] });
  });
});
