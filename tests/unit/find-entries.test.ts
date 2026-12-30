import { expect, test } from 'vitest';
import { findEntries } from '@/lib/find-entries';

const entries = [
  { title: 'A day in Malmö', kind: 'Story' },
  { title: 'Mini Pocket Coach', kind: 'Project' },
  { title: 'First release of the coach', kind: 'Dev log' },
  { title: 'Coach notes', kind: 'News' },
];
const titles = (typed: string) => findEntries(entries, typed).map(({ title }) => title);

test('finds words in any order, in the title or the kind', () => {
  expect(titles('pocket mini')).toEqual(['Mini Pocket Coach']);
  expect(titles('project')).toEqual(['Mini Pocket Coach']);
  expect(titles('robot')).toEqual([]);
});

test('puts titles that begin with the text first', () => {
  expect(titles('coach')[0]).toBe('Coach notes');
});

test('ignores capitals and accents', () => {
  expect(titles('MALMO')).toEqual(['A day in Malmö']);
});

test('gives everything back for an empty search', () => {
  expect(titles('  ')).toHaveLength(entries.length);
});
