import { expect, test } from 'vitest';
import { versionBeside } from '@/lib/release-version';

test('a title that already says the version is not shown with it again', () => {
  for (const title of ['Version 0.1.0', 'v0.1.0', '0.1.0: It walks', 'It walks (0.1.0)', 'This is 0.1.0.']) {
    expect(versionBeside(title, '0.1.0'), title).toBeNull();
  }
  expect(versionBeside('Version 0.1.0', 'v0.1.0')).toBeNull();
});

test('any other title is shown with the version', () => {
  for (const title of ['It walks', 'Better than 10.1.0', 'Fixes from 0.1.0-beta']) {
    expect(versionBeside(title, '0.1.0'), title).toBe('0.1.0');
  }
  expect(versionBeside('It walks', null)).toBeNull();
});
