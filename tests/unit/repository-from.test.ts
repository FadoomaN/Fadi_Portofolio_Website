import { expect, test } from 'vitest';
import { repositoryFrom } from '@/lib/projects';

test.each([
  'https://github.com/owner/robot',
  'https://github.com/owner/robot/',
  'https://www.github.com/owner/robot.git',
  'github.com/owner/robot/tree/main?tab=readme',
  ' owner/robot ',
])('reads the repository in %j', (address) => {
  expect(repositoryFrom(address)).toBe('owner/robot');
});

test('leaves a half-typed name alone', () => {
  expect(repositoryFrom('owner/')).toBe('owner/');
  expect(repositoryFrom('https://github.com/owner/')).toBe('owner/');
});
