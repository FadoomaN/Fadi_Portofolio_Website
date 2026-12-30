import { resultOf, scaleOf, stageOf, type Adjustment } from './crop-geometry';

/** The server makes larger pictures smaller. */
const LONGEST_SIDE = 3840;
const QUALITY = 0.92;

/** The server refuses larger files. */
const MOST_BYTES = 8 * 1024 * 1024;

const write = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));

function hasTransparency(context: CanvasRenderingContext2D, { width, height }: HTMLCanvasElement) {
  const { data } = context.getImageData(0, 0, width, height);
  for (let alpha = 3; alpha < data.length; alpha += 4) {
    if (data[alpha] < 255) return true;
  }
  return false;
}

/** Safari can't write WebP and gives PNG instead, which is far too large for a photo. */
async function encode(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) {
  const picture = await write(canvas, 'image/webp');
  if (picture?.type === 'image/webp') return picture;
  if (picture && picture.size <= MOST_BYTES && hasTransparency(context, canvas)) return picture;

  // JPEG has no transparency and would show it as black.
  context.resetTransform();
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return write(canvas, 'image/jpeg');
}

/** Without the ending of a file, and without what an earlier round added. */
const plainName = (name: string) => name.replace(/\.\w{3,4}$/, '').replace(/, adjusted$/, '');

/** Draws the chosen part of the picture as a file of its own. The library lists it under its name. */
export async function drawPicture(image: HTMLImageElement, adjustment: Adjustment, name: string) {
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

  const file = await encode(canvas, context);
  if (!file) throw new Error('This browser could not adjust the picture.');
  return new File([file], `${plainName(name)}, adjusted.${file.type.split('/')[1]}`, { type: file.type });
}
