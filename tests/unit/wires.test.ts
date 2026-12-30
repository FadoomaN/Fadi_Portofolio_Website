import { describe, expect, test } from 'vitest';
import { drawFullBoard } from '@/app/(site)/experiences/full-board-wires';
import { nextComponent } from '@/app/(site)/experiences/next-component';
import { drawFillings, drawLanes, isStacked, type BoardLayout } from '@/app/(site)/experiences/wires';

const beside: BoardLayout = {
  width: 1200,
  height: 500,
  processor: { left: 550, right: 650, top: 200, bottom: 300, x: 600, y: 250 },
  pads: [50, 180, 310, 440].map((y) => ({ x: 400, y })),
  output: { x: 780, y: 250 },
};
const below: BoardLayout = {
  width: 340,
  height: 800,
  processor: { left: 137, right: 203, top: 280, bottom: 346, x: 170, y: 313 },
  pads: [
    { x: 14, y: 70 },
    { x: 326, y: 70 },
    { x: 90, y: 230 },
    { x: 250, y: 230 },
  ],
  output: { x: 170, y: 390 },
};

const endOf = (path: string) => path.split('L').at(-1)!.split(' ').map(Number);

describe('the wires of the career board', () => {
  test('know when the output stands below the processor', () => {
    expect(isStacked(beside)).toBe(false);
    expect(isStacked(below)).toBe(true);
  });

  test.each([
    ['beside', beside],
    ['below', below],
  ])('begin at each component and end at the output, %s', (_, layout) => {
    const lanes = drawLanes(layout);
    expect(lanes).toHaveLength(4);
    lanes.forEach(({ input, output }, index) => {
      expect(input.startsWith(`M${layout.pads[index].x} ${layout.pads[index].y}L`)).toBe(true);
      const [x, y] = endOf(output);
      expect(Math.abs(x - layout.output.x)).toBeLessThan(10);
      expect(Math.abs(y - layout.output.y)).toBeLessThan(10);
    });
  });

  test('never contain a place that could not be calculated', () => {
    const level = { ...beside, pads: [{ x: 400, y: 230.5 }] };
    const drawn = [beside, below, level].flatMap((layout) => [
      ...drawLanes(layout).flatMap(({ input, output }) => [input, output]),
      ...drawFillings(layout).map(({ path }) => path),
    ]);
    for (const path of drawn) expect(path).toMatch(/^M[-\d. L]+$/);
  });
});

describe('the wires of a board with many components', () => {
  const ROWS = 9;
  const columnEnds = [150, 300, 450];
  const wide: BoardLayout = {
    ...beside,
    height: 900,
    processor: { left: 600, right: 700, top: 400, bottom: 500, x: 650, y: 450 },
    pads: Array.from({ length: ROWS }, (_, row) => columnEnds.map((x) => ({ x, y: 90 + row * 90 }))).flat(),
    output: { x: 790, y: 450 },
  };
  const narrow: BoardLayout = {
    ...below,
    processor: { left: 137, right: 203, top: 20, bottom: 86, x: 170, y: 53 },
    pads: [
      { x: 160, y: 130 },
      { x: 180, y: 130 },
      { x: 160, y: 500 },
    ],
    output: { x: 170, y: 170 },
  };
  const cornersOf = (path: string) =>
    path
      .slice(1)
      .split('L')
      .map((corner) => corner.split(' ').map(Number));

  test('lead from every component to the processor, and on to the output', () => {
    const { lanes } = drawFullBoard(wide);
    expect(lanes).toHaveLength(ROWS * columnEnds.length);
    lanes.forEach(({ input, output }, index) => {
      expect(cornersOf(input)[0]).toEqual([wide.pads[index].x, wide.pads[index].y]);
      expect(endOf(input)[0]).toBe(wide.processor.left);
      expect(endOf(output)).toEqual([wide.output.x, wide.output.y]);
    });
  });

  test('give every row a pin and a turn of its own, between the components and the processor', () => {
    const rows = drawFullBoard(wide).lanes.filter((_, index) => index % columnEnds.length === 0);
    const pins = rows.map(({ input }) => endOf(input)[1]);
    expect(pins).toEqual([...pins].sort((one, other) => one - other));
    expect(new Set(pins).size).toBe(ROWS);
    expect(pins[0]).toBeGreaterThan(wide.processor.top);
    expect(pins[ROWS - 1]).toBeLessThan(wide.processor.bottom);

    const turns = rows.map(({ input }) => cornersOf(input).at(-3)![0]);
    for (const turn of turns) {
      expect(turn).toBeGreaterThan(columnEnds[2]);
      expect(turn).toBeLessThan(wide.processor.left);
    }
    const upper = turns.slice(0, 4);
    expect(upper).toEqual([...upper].sort((one, other) => other - one));
  });

  test('run between two columns when the processor stands above them', () => {
    const { lanes } = drawFullBoard(narrow);
    lanes.forEach(({ input, output }) => {
      expect(endOf(input)).toEqual([narrow.processor.x, narrow.processor.bottom]);
      expect(endOf(output)).toEqual([narrow.output.x, narrow.output.y]);
    });
  });
});

test('the arrow keys follow the rows and the columns of the board', () => {
  expect(nextComponent('ArrowRight', 2, 11, 3)).toBe(3);
  expect(nextComponent('ArrowDown', 2, 11, 3)).toBe(5);
  expect(nextComponent('ArrowDown', 9, 11, 3)).toBe(9);
  expect(nextComponent('ArrowUp', 1, 11, 3)).toBe(1);
  expect(nextComponent('ArrowDown', 3, 4, 1)).toBe(0);
  expect(nextComponent('Tab', 3, 4, 1)).toBeNull();
});
