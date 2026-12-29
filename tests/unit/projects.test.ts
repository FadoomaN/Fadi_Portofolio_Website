import { expect, test } from 'vitest';
import { PROJECT_BLOCK_DEFAULTS, validProjectBlocks } from '@/lib/projects';

const code = { type: 'code', sort_order: 0, data: { ...PROJECT_BLOCK_DEFAULTS.code, code: 'int main() {}' } };

test('accepts complete blocks in order', () => {
  expect(validProjectBlocks([code, { type: 'divider', sort_order: 1, data: { label: '' } }])).toBe(true);
});

test.each([
  ['an unknown type', { ...code, type: 'script' }],
  ['a wrong position', { ...code, sort_order: 3 }],
  ['empty code', { ...code, data: { ...code.data, code: ' ' } }],
  ['missing data', { type: 'text', sort_order: 0 }],
])('rejects %s', (_, block) => {
  expect(validProjectBlocks([block])).toBe(false);
});
