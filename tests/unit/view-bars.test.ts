import { expect, test } from 'vitest';
import { barsOf, comparisonOf, topOf } from '@/app/admin/page-views/view-bars';

const daysOf = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    day: new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10),
    views: 1,
  }));

test('a short period has a bar for each day, a year has one for each week up to today', () => {
  expect(barsOf(daysOf(90))).toHaveLength(90);
  const weeks = barsOf(daysOf(365));
  expect(weeks).toHaveLength(53);
  expect(weeks[0]).toEqual({ from: '2026-01-01', to: '2026-01-01', views: 1 });
  expect(weeks.at(-1)).toEqual({ from: '2026-12-25', to: '2026-12-31', views: 7 });
});

test('the scale ends at a round number that holds the highest bar', () => {
  const top = (views: number) => topOf([{ from: '', to: '', views }]);
  expect([0, 5, 6, 10, 11, 21, 480, 501].map(top)).toEqual([5, 5, 10, 10, 20, 50, 500, 1000]);
});

test('a period is compared with the one before it', () => {
  expect(comparisonOf(1500, 300, 30)).toBe('1,200 more than in the 30 days before.');
  expect(comparisonOf(1, 3, 7)).toBe('2 fewer than in the 7 days before.');
  expect(comparisonOf(3, 3, 7)).toBe('As many as in the 7 days before.');
  expect(comparisonOf(3, 0, 7)).toBe('There were no views in the 7 days before.');
});
