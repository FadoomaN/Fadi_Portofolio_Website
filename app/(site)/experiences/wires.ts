/** Where the parts of the board stand, in pixels from its top left corner. */
export type BoardLayout = {
  width: number;
  height: number;
  processor: { left: number; right: number; top: number; bottom: number; x: number; y: number };
  /** Where the wire of each component begins. */
  pads: Point[];
  /** Where every wire ends. */
  output: Point;
};
export type Point = { x: number; y: number };
export type Corner = [x: number, y: number];

/** The copper from one component to the processor, and on to the output. */
export type Lane = { input: string; output: string };
/** Copper that only fills the board, with the holes at its ends. */
export type Filling = { path: string; holes: Point[] };

const rounded = (value: number) => Math.round(value * 10) / 10;
export const line = (corners: Corner[]) => `M${corners.map((corner) => corner.map(rounded).join(' ')).join('L')}`;

/** On a small screen, the output stands below the processor instead of beside it. */
export const isStacked = ({ processor, output }: BoardLayout) => output.y > processor.bottom;

export function drawLanes(layout: BoardLayout): Lane[] {
  const draw = isStacked(layout) ? stackedLane : sideLane;
  return layout.pads.map((pad, index) => draw(layout, pad, index));
}

export const drawFillings = (layout: BoardLayout): Filling[] =>
  isStacked(layout) ? sideFillings(layout) : [...verticalFillings(layout), ...outputFillings(layout)];

/** The wires reach the processor next to each other, in the order of the components. */
const laneOffset = (index: number, distance: number) => (index - 1.5) * distance;

function sideLane({ processor, output }: BoardLayout, pad: Point, index: number): Lane {
  const offset = laneOffset(index, 13);
  const target = processor.y + offset;
  const width = processor.left - pad.x;
  const height = Math.abs(target - pad.y);
  const down = Math.sign(target - pad.y);
  const slope = Math.min(width * 0.33, height * 0.62);
  const isInnerLane = index === 1 || index === 2;
  const bend = pad.x + width * (isInnerLane ? 0.16 : 0.37);
  const slopeStart = target - down * slope;
  const elbow = Math.min(12, (bend - pad.x) * 0.6, Math.abs(pad.y - slopeStart) / 3);

  const middle = processor.right + (output.x - processor.right) * 0.4;
  const end = output.y + offset * 0.38;
  return {
    input: line([
      [pad.x, pad.y],
      [bend - elbow, pad.y],
      [bend, pad.y + down * elbow],
      [bend, slopeStart],
      [bend + slope, target],
      [processor.left, target],
    ]),
    output: line([
      [processor.right, target],
      [middle, target],
      [middle + Math.abs(end - target), end],
      [output.x, end],
    ]),
  };
}

function stackedLane({ processor, output }: BoardLayout, pad: Point, index: number): Lane {
  const offset = laneOffset(index, 9);
  const side = index % 2 ? 1 : -1;
  const isTopRow = index < 2;
  return {
    input: isTopRow ? aroundTheBoard(processor, pad, side) : straightDown(processor, pad, side),
    output: line([
      [processor.x + offset, processor.bottom],
      [processor.x + offset, output.y - 12],
      [output.x + offset * 0.55, output.y - 5],
      [output.x + offset * 0.55, output.y],
    ]),
  };
}

function aroundTheBoard(processor: BoardLayout['processor'], pad: Point, side: number) {
  const outside = pad.x + side * 10;
  const entry = processor.x + side * 16;
  const level = processor.top - 14;
  return line([
    [pad.x, pad.y],
    [outside, pad.y + 9],
    [outside, level - 10],
    [outside - side * 10, level],
    [entry + side * 6, level],
    [entry, level + 6],
    [entry, processor.top],
  ]);
}

function straightDown(processor: BoardLayout['processor'], pad: Point, side: number) {
  const entry = processor.x + side * 6;
  const level = processor.top - 23;
  return line([
    [pad.x, pad.y],
    [pad.x, level - 6],
    [pad.x - side * 6, level],
    [entry, level],
    [entry, processor.top],
  ]);
}

/** Above and below the processor. */
export function verticalFillings({ processor, height }: BoardLayout): Filling[] {
  return [-1, 1].flatMap((direction) => {
    const start = direction === 1 ? processor.bottom : processor.top;
    const room = direction === 1 ? height - start : start;
    return [-1, 1].flatMap((side) =>
      [0, 1, 2, 3].map((position) => {
        const reach = Math.min(room - 16, 48 + (3 - position) * 25);
        const x = processor.x + side * (4 + position * 10);
        const drift = side * (15 + position * 6);
        const bend = start + direction * (reach - 30);
        const end = { x: x + drift, y: start + direction * reach };
        const path = line([
          [x, start],
          [x, bend],
          [end.x, bend + direction * 24],
          [end.x, end.y],
        ]);
        return { path, holes: [end] };
      }),
    );
  });
}

const ROOM_FOR_OUTPUT_FILLINGS = 98;

/** Between the processor and the output, above and below the wires. */
function outputFillings({ processor, output }: BoardLayout): Filling[] {
  if (output.x - processor.right < ROOM_FOR_OUTPUT_FILLINGS) return [];
  return [-1, 1].flatMap((direction) =>
    [0, 10, 20].map((offset) => {
      const start = { x: processor.right + 8 + offset, y: processor.y + direction * (39 + offset) };
      const end = { x: output.x - 9 - offset * 0.65, y: start.y + direction * 75 };
      const path = line([
        [start.x, start.y],
        [start.x + 20, start.y + direction * 20],
        [end.x - 26, start.y + direction * 20],
        [end.x, start.y + direction * 46],
        [end.x, end.y],
      ]);
      return { path, holes: [start, end] };
    }),
  );
}

/** Beside the processor, on a small screen. */
function sideFillings({ processor, width }: BoardLayout): Filling[] {
  return [-1, 1].flatMap((side) =>
    [0, 1, 2, 3].map((position) => {
      const x = side === 1 ? processor.right : processor.left;
      const y = processor.y + laneOffset(position, 9);
      const bend = x + side * (Math.min(width * 0.16, 80) - position * 5);
      const end = { x: bend + side * 36, y: y + (position % 2 ? 15 : -15) };
      const path = line([
        [x, y],
        [bend, y],
        [bend + side * 15, end.y],
        [end.x, end.y],
      ]);
      return { path, holes: [end] };
    }),
  );
}
