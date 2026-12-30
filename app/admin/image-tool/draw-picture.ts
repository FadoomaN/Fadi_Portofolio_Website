import { resultOf, scaleOf, stageOf, type Adjustment } from './crop-geometry';

/** The server makes larger pictures smaller. */
const LONGEST_SIDE = 3840;
const QUALITY = 0.92;

/** Safari can't write WebP and gives PNG instead, which is far too large for a photo. */
async function encode(canvas: HTMLCanvasElement, isPhoto: boolean) {
  const write = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));
  const picture = await write('image/webp');
  if (picture?.type === 'image/webp') return picture;
  return isPhoto ? write('image/jpeg') : picture;
}

const nameOf = (src: string) =>
  decodeURIComponent(new URL(src, window.location.href).pathname.split('/').at(-1) ?? '').replace(/\.\w+$/, '');

/** Draws the chosen part of the picture as a file of its own. */
export async function drawPicture(image: HTMLImageElement, adjustment: Adjustment) {
  const picture = { width: image.naturalWidth, height: image.naturalHeight };
  const { turns, tilt, pan, frame } = adjustment;
  const stage = stageOf(picture, turns);
  const { width, height, scale } = resultOf(picture, adjustment, LONGEST_SIDE);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not adjust the picture.');
  context.imageSmoothingQuality = 'high';
  context.scale(scale, scale);
  context.translate(-frame.x * stage.width, -frame.y * stage.height);
  context.translate(stage.width / 2 + pan.x, stage.height / 2 + pan.y);
  context.rotate(((turns * 90 + tilt) * Math.PI) / 180);
  const enlarged = scaleOf(picture, adjustment);
  context.scale(enlarged, enlarged);
  context.drawImage(image, -picture.width / 2, -picture.height / 2);

  const file = await encode(canvas, /\.jpe?g$/i.test(new URL(image.src).pathname));
  if (!file) throw new Error('This browser could not adjust the picture.');
  return new File([file], `${nameOf(image.src)}-adjusted.${file.type.split('/')[1]}`, { type: file.type });
}
