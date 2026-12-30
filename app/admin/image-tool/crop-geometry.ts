/** Lengths are in pixels of the picture, as it stands after its quarter turns. */
export type Size = { width: number; height: number };
export type Point = { x: number; y: number };

/** The chosen part of the stage, in parts of its width and height. */
export type Frame = Point & Size;
export type Corner = 'top left' | 'top right' | 'bottom left' | 'bottom right';

export type Adjustment = {
  /** Quarter turns to the right, 0 to 3. */
  turns: number;
  /** Degrees on top of the quarter turns, for a crooked horizon. */
  tilt: number;
  /** 1 shows as much of the picture as fits. */
  zoom: number;
  /** How far the picture is moved from the middle of the stage. */
  pan: Point;
  frame: Frame;
};

export const WHOLE: Frame = { x: 0, y: 0, width: 1, height: 1 };
export const UNCHANGED: Adjustment = { turns: 0, tilt: 0, zoom: 1, pan: { x: 0, y: 0 }, frame: WHOLE };
export const MAX_ZOOM = 4;
export const MAX_TILT = 45;
const SMALLEST_FRAME = 0.05;

const between = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value));
const radians = (degrees: number) => (degrees * Math.PI) / 180;

function rotated({ x, y }: Point, degrees: number): Point {
  const cos = Math.cos(radians(degrees));
  const sin = Math.sin(radians(degrees));
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

/** The stage is as large as the picture after its quarter turns. */
export const stageOf = ({ width, height }: Size, turns: number): Size =>
  turns % 2 ? { width: height, height: width } : { width, height };

/** How much of a tilted picture the stage takes up, along the sides of the picture. */
function reachOf({ width, height }: Size, tilt: number): Size {
  const cos = Math.cos(radians(Math.abs(tilt)));
  const sin = Math.sin(radians(Math.abs(tilt)));
  return { width: width * cos + height * sin, height: width * sin + height * cos };
}

/** How much the picture is enlarged. A tilted one is larger, so that no corner of the stage is empty. */
export function scaleOf(picture: Size, { turns, tilt, zoom }: Adjustment) {
  const stage = stageOf(picture, turns);
  const reach = reachOf(stage, tilt);
  return zoom * Math.max(reach.width / stage.width, reach.height / stage.height);
}

/** Moves the picture back as far as needed to fill the stage. */
export function filled(picture: Size, adjustment: Adjustment): Adjustment {
  const { turns, tilt, pan } = adjustment;
  const stage = stageOf(picture, turns);
  const reach = reachOf(stage, tilt);
  const scale = scaleOf(picture, adjustment);
  const roomX = Math.max(0, (stage.width * scale - reach.width) / 2);
  const roomY = Math.max(0, (stage.height * scale - reach.height) / 2);
  const along = rotated(pan, -tilt);
  const allowed = { x: between(-roomX, along.x, roomX), y: between(-roomY, along.y, roomY) };
  return { ...adjustment, pan: rotated(allowed, tilt) };
}

export const moveFrame = (frame: Frame, by: Point): Frame => ({
  ...frame,
  x: between(0, frame.x + by.x, 1 - frame.width),
  y: between(0, frame.y + by.y, 1 - frame.height),
});

/** Moves one corner while the opposite one stays. `shape` is width divided by height on the stage, or null for any. */
export function resizeFrame(frame: Frame, corner: Corner, by: Point, shape: number | null): Frame {
  const isLeft = corner.endsWith('left');
  const isTop = corner.startsWith('top');
  const right = frame.x + frame.width;
  const bottom = frame.y + frame.height;
  const room = { width: isLeft ? right : 1 - frame.x, height: isTop ? bottom : 1 - frame.y };

  const wider = isLeft ? -by.x : by.x;
  const higher = isTop ? -by.y : by.y;

  let width = between(SMALLEST_FRAME, frame.width + wider, room.width);
  let height = between(SMALLEST_FRAME, frame.height + higher, room.height);
  if (shape) {
    // The larger of the two movements decides, so that a corner follows in every direction.
    const growth = Math.abs(higher * shape) > Math.abs(wider) ? higher * shape : wider;
    const smallest = SMALLEST_FRAME * Math.max(1, shape);
    width = between(smallest, frame.width + growth, Math.min(room.width, room.height * shape));
    height = width / shape;
  }
  return { x: isLeft ? right - width : frame.x, y: isTop ? bottom - height : frame.y, width, height };
}

/** The largest frame of a shape, in the middle. `shape` is measured like in resizeFrame. */
export function largestFrame(shape: number | null): Frame {
  if (!shape) return WHOLE;
  const width = Math.min(1, shape);
  const height = width / shape;
  return { x: (1 - width) / 2, y: (1 - height) / 2, width, height };
}

/** The size of the finished picture. Every pixel of the original stays one pixel, up to the longest side allowed. */
export function resultOf(picture: Size, adjustment: Adjustment, longest: number) {
  const { turns, frame } = adjustment;
  const stage = stageOf(picture, turns);
  const perPixel = 1 / scaleOf(picture, adjustment);
  const full = { width: frame.width * stage.width * perPixel, height: frame.height * stage.height * perPixel };
  const scale = perPixel * Math.min(1, longest / Math.max(full.width, full.height));
  return {
    width: Math.max(1, Math.round(frame.width * stage.width * scale)),
    height: Math.max(1, Math.round(frame.height * stage.height * scale)),
    /** Pixels of the result for one pixel of the stage. */
    scale,
  };
}
