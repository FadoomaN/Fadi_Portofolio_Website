import { describe, expect, it } from 'vitest';
import { showsWhole } from '@/app/components/cover-fit';

describe('showsWhole', () => {
  it.each([
    ['a small icon', 96, 96],
    ['a small wide picture', 300, 160],
    ['a large square logo', 1024, 1024],
    ['an almost square logo', 1024, 960],
  ])('shows %s whole', (_, width, height) => {
    expect(showsWhole(width, height)).toBe(true);
  });

  it.each([
    ['a wide photo', 1600, 900],
    ['a photo in 4:3', 1200, 900],
    ['a standing photo', 900, 1200],
  ])('lets %s fill the card', (_, width, height) => {
    expect(showsWhole(width, height)).toBe(false);
  });
});
