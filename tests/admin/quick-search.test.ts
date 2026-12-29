import { expect, test } from 'vitest';
import { search } from '@/app/admin/quick-search';

const entries = ['Media', 'New news post', 'News from the lab', 'Robot arm'].map((name) => ({ name }));
const names = (text: string) => search(entries, text).map(({ name }) => name);

test('names that start with the text come first, and every word must occur', () => {
  expect(names('news')).toEqual(['News from the lab', 'New news post']);
  expect(names('  ARM rob ')).toEqual(['Robot arm']);
  expect(names('arm lab')).toEqual([]);
  expect(names('')).toHaveLength(4);
});
