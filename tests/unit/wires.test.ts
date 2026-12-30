import { describe, expect, test } from 'vitest';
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
