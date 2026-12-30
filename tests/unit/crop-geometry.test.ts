import { describe, expect, test } from 'vitest';
import {
  filled,
  largestFrame,
  moveFrame,
  resizeFrame,
  resultOf,
  scaleOf,
  stageOf,
  UNCHANGED,
  WHOLE,
} from '@/app/admin/image-tool/crop-geometry';

const picture = { width: 400, height: 200 };

test('a picture that is not changed keeps its size', () => {
  expect(resultOf(picture, UNCHANGED, 3840)).toEqual({ width: 400, height: 200, scale: 1 });
});

test('a quarter turn swaps width and height', () => {
  expect(stageOf(picture, 1)).toEqual({ width: 200, height: 400 });
  expect(resultOf(picture, { ...UNCHANGED, turns: 3 }, 3840)).toMatchObject({ width: 200, height: 400 });
});

test('the result has the pixels of the chosen part, and no longer side than allowed', () => {
  const half = { ...UNCHANGED, frame: { x: 0.5, y: 0, width: 0.5, height: 1 } };
  expect(resultOf(picture, half, 3840)).toMatchObject({ width: 200, height: 200 });
  expect(resultOf(picture, { ...UNCHANGED, zoom: 2 }, 3840)).toMatchObject({ width: 200, height: 100 });
  expect(resultOf(picture, UNCHANGED, 100)).toMatchObject({ width: 100, height: 50 });
});

test('a tilted picture is enlarged until it covers every corner of the stage', () => {
  for (const tilt of [-45, -10, 7, 45]) {
    for (const far of [-1000, 0, 1000]) {
      const adjustment = filled(picture, { ...UNCHANGED, tilt, zoom: 1.3, pan: { x: far, y: far / 3 } });
      const scale = scaleOf(picture, adjustment);
      const angle = (-tilt * Math.PI) / 180;
      for (const cornerX of [-200, 200]) {
        for (const cornerY of [-100, 100]) {
          const x = cornerX - adjustment.pan.x;
          const y = cornerY - adjustment.pan.y;
          const along = x * Math.cos(angle) - y * Math.sin(angle);
          const across = x * Math.sin(angle) + y * Math.cos(angle);
          expect(Math.abs(along)).toBeLessThanOrEqual(200 * scale + 1e-6);
          expect(Math.abs(across)).toBeLessThanOrEqual(100 * scale + 1e-6);
        }
      }
    }
  }
});

test('a picture that just fits cannot be moved', () => {
  const { pan } = filled(picture, { ...UNCHANGED, pan: { x: 50, y: -50 } });
  expect(pan.x).toBeCloseTo(0);
  expect(pan.y).toBeCloseTo(0);
});

describe('the frame', () => {
  const frame = { x: 0.2, y: 0.2, width: 0.5, height: 0.5 };

  test('stays on the picture', () => {
    expect(moveFrame(frame, { x: 9, y: -9 })).toEqual({ ...frame, x: 0.5, y: 0 });
  });

  test('keeps the corner opposite to the one that moves', () => {
    const smaller = resizeFrame(frame, 'top left', { x: 0.1, y: 0.2 }, null);
    expect(smaller.x + smaller.width).toBeCloseTo(0.7);
    expect(smaller.y + smaller.height).toBeCloseTo(0.7);
    expect(smaller.width).toBeCloseTo(0.4);
    expect(smaller.height).toBeCloseTo(0.3);
  });

  test('never disappears and never leaves the picture', () => {
    expect(resizeFrame(frame, 'bottom right', { x: -9, y: -9 }, null)).toMatchObject({ width: 0.05, height: 0.05 });
    expect(resizeFrame(frame, 'bottom right', { x: 9, y: 9 }, null)).toMatchObject({ width: 0.8, height: 0.8 });
  });

  test('with a chosen shape follows the larger movement, also straight up or down', () => {
    const smaller = resizeFrame(frame, 'bottom right', { x: 0, y: -0.1 }, 1);
    expect(smaller.width).toBeCloseTo(0.4);
    expect(smaller.height).toBeCloseTo(0.4);
    const larger = resizeFrame(frame, 'top left', { x: 0.01, y: -0.1 }, 1);
    expect(larger.width).toBeCloseTo(0.6);
    expect(larger.height).toBeCloseTo(0.6);
  });

  test('keeps a chosen shape', () => {
    const resized = resizeFrame(frame, 'bottom right', { x: 9, y: 0 }, 0.5);
    expect(resized.width / resized.height).toBeCloseTo(0.5);
    expect(resized.y + resized.height).toBeLessThanOrEqual(1 + 1e-9);
    expect(largestFrame(0.5)).toEqual({ x: 0.25, y: 0, width: 0.5, height: 1 });
    expect(largestFrame(2)).toEqual({ x: 0, y: 0.25, width: 1, height: 0.5 });
    expect(largestFrame(null)).toEqual(WHOLE);
  });
});
