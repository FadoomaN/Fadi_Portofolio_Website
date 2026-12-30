import { safeReference } from '@/lib/content';
import { InputError } from '@/lib/input-error';

/** An image as every editor shows and saves it. The focal point is in percent and belongs to this use of the file. */
export type Image = { src: string; alt: string; focalX: number; focalY: number };

const isPosition = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 100;

/** Checks an image of a form. `name` is its field, and `label` starts the messages, such as "The cover". */
export function readImageInput(value: unknown, name: string, label: string): Image | null {
  if (value === null || value === undefined) return null;
  const image = typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const { src, alt = '', focalX = 50, focalY = 50 } = image;
  if (typeof src !== 'string' || src.length > 2000 || !safeReference(src)) {
    throw new InputError(`${label} needs an https:// address or a local path.`, name);
  }
  if (typeof alt !== 'string' || alt.length > 300)
    throw new InputError(`${label} description can be up to 300 characters.`, name);
  if (!isPosition(focalX) || !isPosition(focalY)) throw new InputError(`${label} position is invalid.`, name);
  return { src, alt, focalX, focalY };
}

/** An image from the columns of a table. */
export function storedImage(src: unknown, alt: unknown, x: unknown, y: unknown): Image | null {
  const address = typeof src === 'string' ? safeReference(src) : undefined;
  return address
    ? { src: address, alt: typeof alt === 'string' ? alt : '', focalX: Number(x ?? 50), focalY: Number(y ?? 50) }
    : null;
}
