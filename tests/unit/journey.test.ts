import { expect, test } from 'vitest';
import { newestStories, type StorySummary } from '@/lib/journey';

const story = (title: string, date: string | null): StorySummary => ({
  id: title,
  slug: title,
  title,
  description: '',
  date,
  image: null,
});

test('the newest stories come first, and stories without a date last', () => {
  const stories = [story('undated', null), story('spring', '2026-04-01'), story('autumn', '2026-10-01')];
  expect(newestStories(stories, 2).map(({ title }) => title)).toEqual(['autumn', 'spring']);
  expect(stories[0].title).toBe('undated');
});
