import sharp from 'sharp';
import type { Logo } from '@/lib/logo';
import { fetchInTime } from '@/lib/supabase/fetch-in-time';

const SIDE = 96;
/** Every logo is brought to this size first, so that empty edges can be cut from small and large ones alike. */
const ROUGH_SIDE = 512;
const MARGIN = 6;
const CORNER = 18;
const MAX_PIXELS = 50_000_000;
const DARK = '#070a0d';
const LIGHT = '#fafbfc';
/** Below this, from 0 to 255, a logo is too dark for a dark tile. */
const DARK_LOGO = 90;

const flat = (background: string) => sharp({ create: { width: SIDE, height: SIDE, channels: 4, background } });

/** Without the empty edges, as large as the tile allows. */
async function fit(file: Buffer) {
  const inner = SIDE - 2 * MARGIN;
  const image = await sharp(file, { limitInputPixels: MAX_PIXELS })
    .resize(ROUGH_SIDE, ROUGH_SIDE, { fit: 'inside' })
    .ensureAlpha()
    .png()
    .toBuffer();
  const trimmed = await sharp(image).trim().toBuffer();
  return sharp(trimmed)
    .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
}

/** The shape of the logo in white. */
const inWhite = (logo: Buffer) =>
  flat('#fff')
    .resize(SIDE - 2 * MARGIN)
    .composite([{ input: logo, blend: 'dest-in' }])
    .png()
    .toBuffer();

async function isDark(logo: Buffer) {
  const { data } = await sharp(logo).raw().toBuffer({ resolveWithObject: true });
  let light = 0;
  let weight = 0;
  for (let pixel = 0; pixel < data.length; pixel += 4) {
    const [red, green, blue, alpha] = data.subarray(pixel, pixel + 4);
    light += (0.2126 * red + 0.7152 * green + 0.0722 * blue) * alpha;
    weight += alpha;
  }
  return weight > 0 && light / weight < DARK_LOGO;
}

/** Draws the logo on a tile of its own, because a browser tab can be light or dark. */
export async function drawTabLogo(file: Buffer, followsTheme: boolean) {
  const fitted = await fit(file);
  const logo = followsTheme ? await inWhite(fitted) : fitted;
  const tile = (await isDark(logo)) ? LIGHT : DARK;
  const corners = Buffer.from(
    `<svg width="${SIDE}" height="${SIDE}"><rect width="100%" height="100%" rx="${CORNER}"/></svg>`,
  );
  return flat(tile)
    .composite([
      { input: logo, left: MARGIN, top: MARGIN },
      { input: corners, blend: 'dest-in' },
    ])
    .png()
    .toBuffer();
}

let latest: { key: string; picture: Promise<Buffer> } | null = null;

async function readAndDraw({ src, followsTheme }: Logo) {
  const response = await fetchInTime(src);
  if (!response.ok) throw new Error(`The logo could not be read: ${response.status}`);
  return drawTabLogo(Buffer.from(await response.arrayBuffer()), followsTheme);
}

/** Drawn once for each logo, because every visitor asks for it. */
export function tabLogo(logo: Logo) {
  const key = `${logo.src} ${logo.followsTheme}`;
  if (latest?.key !== key) {
    const picture = readAndDraw(logo);
    latest = { key, picture };
    picture.catch(() => {
      if (latest?.picture === picture) latest = null;
    });
  }
  return latest.picture;
}
