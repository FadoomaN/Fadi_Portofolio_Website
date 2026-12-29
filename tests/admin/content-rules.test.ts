import { expect, test } from 'vitest';
import { prepareAboutSections } from '@/lib/about';
import { validProjectBlocks } from '@/lib/projects';

const section = {
  id: '3f0c7f4e-0d0c-4a57-9d0e-0a4f0f3d2b11', label: '01', heading: 'Heading', body: '',
  media_position: 'left', media_shape: 'square',
};
const position = (x: unknown, y: unknown) => {
  const [saved] = prepareAboutSections([{ ...section, media_position_x: x, media_position_y: y }]);
  return [saved.media_position_x, saved.media_position_y];
};

test('an About image can sit at the left or top edge', () => {
  expect(position(0, 0)).toEqual([0, 0]);
  expect(position(100, 30)).toEqual([100, 30]);
});

test('a missing About image position is centred', () => {
  expect(position(undefined, null)).toEqual([50, 50]);
  expect(position('', 'left')).toEqual([50, 50]);
});

const image = (alt?: unknown) => [{ type: 'image', sort_order: 0, data: { mediaReference: '/images/rover.png', alt } }];

test('project images accept a written description', () => {
  expect(validProjectBlocks(image('Rover on the test track'))).toBe(true);
  expect(validProjectBlocks(image('x'.repeat(300)))).toBe(true);
  expect(validProjectBlocks(image())).toBe(true);
});

test('project image descriptions are limited to 300 characters', () => {
  expect(validProjectBlocks(image('x'.repeat(301)))).toBe(false);
});
