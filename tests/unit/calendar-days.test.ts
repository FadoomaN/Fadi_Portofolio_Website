import { expect, test } from 'vitest';
import { dayOf, entriesByDay, weeksOf } from '@/app/admin/content/calendar-days';
import type { ListedItem } from '@/app/admin/content/content-api';

test('a month is shown as whole weeks that start on Monday', () => {
  const weeks = weeksOf(new Date(2027, 1, 1));
  expect(weeks).toHaveLength(4);
  expect([weeks[0][0], weeks[3][6]].map(dayOf)).toEqual(['2027-02-01', '2027-02-28']);
  const longer = weeksOf(new Date(2026, 7, 1));
  expect(longer).toHaveLength(6);
  expect([longer[0][0], longer[5][6]].map(dayOf)).toEqual(['2026-07-27', '2026-09-06']);
});

test('an item is on the day it was published and on the day it is planned for', () => {
  const noon = (day: number) => new Date(2027, 0, day, 12).toISOString();
  const item = (id: string, liveAt: string | null, publishAt?: string) =>
    ({ id, liveAt, schedule: publishAt ? { publishAt, announce: false, error: null } : null }) as ListedItem;
  const days = entriesByDay([item('new', null, noon(5)), item('changed', noon(3), noon(5)), item('draft', null)]);
  expect(Object.keys(days)).toEqual(['2027-01-03', '2027-01-05']);
  expect(days['2027-01-03']).toMatchObject([{ item: { id: 'changed' }, isPlanned: false }]);
  expect(days['2027-01-05'].map(({ item, isPlanned }) => [item.id, isPlanned])).toEqual([
    ['new', true],
    ['changed', true],
  ]);
});
