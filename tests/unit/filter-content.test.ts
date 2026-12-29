import { expect, test } from 'vitest';
import { filterContent } from '@/lib/filter-content';

const threads = [
  { title: 'First thread to test', description: 'Cooking experiments', category: 'Food' },
  { title: 'Weekend notes', description: 'Sports and running', category: 'Fitness' },
];
const search = (words: string) =>
  filterContent(threads, words, (thread) => [thread.title, thread.description, thread.category]).map(
    ({ title }) => title,
  );

test.each([
  ['the title', 'FIRST'],
  ['the description', 'cooking'],
  ['the category', 'FOOD'],
])('search finds words in %s, in any case', (_, words) => {
  expect(search(words)).toEqual(['First thread to test']);
});

test('search shows nothing without a match, and everything without words', () => {
  expect(search('missing')).toEqual([]);
  expect(search('  ')).toHaveLength(2);
});
