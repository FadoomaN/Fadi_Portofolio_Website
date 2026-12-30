import sharp from 'sharp';
import { InputError } from '@/lib/input-error';

export type ImageFile = { data: Buffer; type: string; extension: string; width: number; height: number };

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 50_000_000;
const MAX_SIDE = 3840;
const FORMATS = {
  jpeg: { type: 'image/jpeg', extension: 'jpg' },
  png: { type: 'image/png', extension: 'png' },
  webp: { type: 'image/webp', extension: 'webp' },
  gif: { type: 'image/gif', extension: 'gif' },
} as const;

/** The first bytes decide the type. The name and the type that the browser sends prove nothing. */
function formatOf(data: Buffer): keyof typeof FORMATS | null {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpeg';
  if (data.subarray(0, 8).equals(Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'))) return 'png';
  if (/^GIF8[79]a/.test(data.toString('latin1', 0, 6))) return 'gif';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

/**
 * Checks an uploaded image. Photos lose their hidden details, such as the place where they were
 * taken, and very large ones are made smaller. An image that needs neither is stored as it is.
 */
export async function readImage(file: File): Promise<ImageFile> {
  if (!file.size || file.size > MAX_BYTES) throw new InputError('Images must be 8 MB or smaller.', 'file');
  const original = Buffer.from(await file.arrayBuffer());
  const format = formatOf(original);
  if (!format) throw new InputError('Upload a JPEG, PNG, WebP or GIF image. Video is not enabled yet.', 'file');

  try {
    const {
      exif,
      xmp,
      iptc,
      orientation = 1,
      pages = 1,
      width,
      height,
      pageHeight,
    } = await sharp(original, { limitInputPixels: MAX_PIXELS }).metadata();
    const isAnimated = pages > 1;
    const isTooLarge = !isAnimated && Math.max(width, height) > MAX_SIDE;
    const image = sharp(original, { limitInputPixels: MAX_PIXELS, animated: isAnimated });
    if (!exif && !xmp && !iptc && orientation === 1 && !isTooLarge) {
      await image.stats(); // Reads the whole image, so that a damaged file is refused.
      return { data: original, ...FORMATS[format], width, height: pageHeight ?? height };
    }
    if (!isAnimated)
      image.autoOrient().resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true });
    if (format === 'jpeg') image.jpeg({ quality: 90 });
    if (format === 'webp') image.webp({ quality: 90 });
    const { data, info } = await image.toBuffer({ resolveWithObject: true });
    return { data, ...FORMATS[format], width: info.width, height: info.pageHeight ?? info.height };
  } catch {
    throw new InputError(
      'This image is damaged or too large to read. Save it again in an image program, then retry.',
      'file',
    );
  }
}
