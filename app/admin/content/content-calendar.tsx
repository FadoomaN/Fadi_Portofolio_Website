'use client';

import { useState } from 'react';
import { Screen } from '../components/screen';
import { Loading, useLoaded } from '../use-loaded';
import { dayOf, entriesByDay, weeksOf, type CalendarEntry } from './calendar-days';
import type { ListedItem } from './content-api';
import { itemPath, openPath } from './content-kinds';
import { follow } from './item-rows';
import './content-calendar.css';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const dayName = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

const thisMonth = () => new Date(new Date().getFullYear(), new Date().getMonth(), 1);

export default function ContentCalendar() {
  const { result, error, retry } = useLoaded<{ items: ListedItem[] }>('/api/admin/items');
  return (
    <Screen
      title="Calendar"
      description="What becomes public at a chosen time, and when each item was last published. Choose a time with “Publish later” in the item."
      actions={
        <button type="button" className="admin-button" onClick={() => openPath('/content')}>
          Back to content
        </button>
      }
    >
      {result ? <Months items={result.items} /> : <Loading error={error} retry={retry} />}
    </Screen>
  );
}

function Months({ items }: { items: ListedItem[] }) {
  const [month, setMonth] = useState(thisMonth);
  const days = entriesByDay(items);
  const go = (months: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + months, 1));
  return (
    <>
      <div className="calendar-months">
        <h2 aria-live="polite">{monthName.format(month)}</h2>
        <button type="button" className="admin-button" onClick={() => setMonth(thisMonth())}>
          Today
        </button>
        <button type="button" className="admin-button is-square" aria-label="The month before" onClick={() => go(-1)}>
          ←
        </button>
        <button type="button" className="admin-button is-square" aria-label="The next month" onClick={() => go(1)}>
          →
        </button>
      </div>
      <Month month={month} days={days} />
    </>
  );
}

type MonthProps = { month: Date; days: Record<string, CalendarEntry[]> };

/** A grid with whole weeks. On a phone it becomes a list of the days that have something. */
function Month({ month, days }: MonthProps) {
  const weeks = weeksOf(month);
  const isInMonth = (date: Date) => date.getMonth() === month.getMonth();
  const isEmpty = !weeks.flat().some((date) => isInMonth(date) && days[dayOf(date)]);
  return (
    <>
      <table className="calendar">
        <thead>
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th key={weekday} scope="col">
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={dayOf(week[0])}>
              {week.map((date) => (
                <Day key={dayOf(date)} date={date} entries={days[dayOf(date)] ?? []} isInMonth={isInMonth(date)} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {isEmpty && <p className="content-quiet calendar-empty">Nothing in this month.</p>}
    </>
  );
}

type DayProps = { date: Date; entries: CalendarEntry[]; isInMonth: boolean };

function Day({ date, entries, isInMonth }: DayProps) {
  const isToday = dayOf(date) === dayOf(new Date());
  return (
    <td data-outside={!isInMonth || undefined} data-empty={!entries.length || undefined}>
      <time dateTime={dayOf(date)} aria-label={dayName.format(date)} aria-current={isToday ? 'date' : undefined}>
        <span>{date.getDate()}</span>
      </time>
      {entries.length > 0 && (
        <ul>
          {entries.map((entry) => (
            <Entry key={`${entry.item.id}-${entry.isPlanned}`} {...entry} />
          ))}
        </ul>
      )}
    </td>
  );
}

function Entry({ item: { kind, id, title, schedule }, at, isPlanned }: CalendarEntry) {
  const path = itemPath(kind, id);
  const hasFailed = isPlanned && Boolean(schedule?.error);
  const state = hasFailed ? 'not published, see why' : isPlanned ? 'planned' : 'published';
  return (
    <li data-planned={isPlanned || undefined} data-failed={hasFailed || undefined}>
      <a href={path} onClick={(event) => follow(event, path)}>
        <strong>{title || 'Untitled'}</strong>
        <small>
          {time.format(new Date(at))} {state}
        </small>
      </a>
    </li>
  );
}
