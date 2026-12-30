import { expect, test } from 'vitest';
import { sortedBy, type PageCounts } from '@/app/admin/comments/feedback-pages';

const page = (title: string, likes: number, latestAt: string): PageCounts => ({
  on: 'project',
  title,
  path: `/projects/${title}`,
  likes,
  dislikes: 0,
  comments: 0,
  waiting: 0,
  latestAt,
});
const pages = [
  page('old', 5, '2026-12-01T10:00:00Z'),
  page('new', 5, '2026-12-03T10:00:00Z'),
  page('liked', 9, '2026-12-02T10:00:00Z'),
];
const titles = (column: 'latestAt' | 'likes') => sortedBy(pages, column).map(({ title }) => title);

test('pages are listed with the latest activity first', () => {
  expect(titles('latestAt')).toEqual(['new', 'liked', 'old']);
});

test('the most liked page comes first, and then the latest of those with as many likes', () => {
  expect(titles('likes')).toEqual(['liked', 'new', 'old']);
});
