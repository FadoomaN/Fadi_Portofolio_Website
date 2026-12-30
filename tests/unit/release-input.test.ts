import { describe, expect, test } from 'vitest';
import { readDraftChanges, readRelease } from '@/lib/server/release-input';

const change = { type: 'added', text: 'A second arm' };

describe('what changed in a release', () => {
  test('may have empty lines in a draft, which are left out when publishing', () => {
    const changes = [change, { type: 'fixed', text: '  ' }, { type: 'removed', text: ' The cable ' }];
    expect(readDraftChanges(changes)).toEqual(changes);
    expect(readRelease({ kind: 'release', version: '2.0', changes })).toEqual({
      kind: 'release',
      changes: [change, { type: 'removed', text: 'The cable' }],
    });
  });

  test.each([
    ['an unknown type', [{ type: 'secret', text: 'x' }]],
    ['something else in a change', [{ ...change, html: '<b>' }]],
    ['text that is too long', [{ type: 'added', text: 'a'.repeat(301) }]],
    ['too many', Array(41).fill(change)],
    ['something that is not a list', 'added'],
  ])('refuses %s', (_, changes) => {
    expect(() => readDraftChanges(changes)).toThrow(expect.objectContaining({ field: 'changes' }));
  });
});

test('a dev log is a log unless it says otherwise, and a log has no changes', () => {
  expect(readRelease({})).toEqual({ kind: 'log', changes: [] });
  expect(readRelease({ kind: 'log', changes: [change] })).toEqual({ kind: 'log', changes: [] });
  expect(() => readRelease({ kind: 'beta' })).toThrow('Choose log or release.');
});

test('a release needs a version', () => {
  for (const version of [undefined, null, '', ' ']) {
    expect(() => readRelease({ kind: 'release', version })).toThrow(expect.objectContaining({ field: 'version' }));
  }
});
