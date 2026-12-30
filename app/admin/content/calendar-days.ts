import type { ListedItem } from './content-api';

/** Something that happens to an item on one day. */
export type CalendarEntry = { item: ListedItem; at: string; isPlanned: boolean };

/** A day in the time zone of the owner, such as 2026-12-30. */
export const dayOf = (moment: Date) => moment.toLocaleDateString('en-CA');

/** The month as whole weeks from Monday to Sunday, with the last and first days of the months beside it. */
export function weeksOf(month: Date): Date[][] {
  const year = month.getFullYear();
  const index = month.getMonth();
  const mondayBefore = 1 - ((new Date(year, index, 1).getDay() + 6) % 7);
  const lastDay = new Date(year, index + 1, 0).getDate();
  const weeks: Date[][] = [];
  for (let monday = mondayBefore; monday <= lastDay; monday += 7) {
    weeks.push(Array.from({ length: 7 }, (_, weekday) => new Date(year, index, monday + weekday)));
  }
  return weeks;
}

/** What is planned, and what was last made public, by day and in order of time. */
export function entriesByDay(items: ListedItem[]) {
  const entries: CalendarEntry[] = [];
  for (const item of items) {
    const { schedule, liveAt } = item;
    if (schedule) entries.push({ item, at: schedule.publishAt, isPlanned: true });
    if (liveAt) entries.push({ item, at: liveAt, isPlanned: false });
  }
  entries.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  const days: Record<string, CalendarEntry[]> = {};
  for (const entry of entries) {
    const day = dayOf(new Date(entry.at));
    days[day] = [...(days[day] ?? []), entry];
  }
  return days;
}
