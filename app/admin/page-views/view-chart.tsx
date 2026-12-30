'use client';

import { useState } from 'react';
import { formatDay } from '../content/content-kinds';
import { barsOf, topOf, type Bar, type DayViews } from './view-bars';

const nameOf = ({ from, to }: Bar) => (from === to ? formatDay(from) : `${formatDay(from)} to ${formatDay(to)}`);
const viewsOf = (views: number) => `${views.toLocaleString('en-GB')} ${views === 1 ? 'view' : 'views'}`;

/** Views over time. The line above the bars names the one under the pointer, and the table has every number. */
export default function ViewChart({ days }: { days: DayViews[] }) {
  const [pointed, setPointed] = useState<Bar | null>(null);
  const bars = barsOf(days);
  const top = topOf(bars);
  const highest = bars.reduce((best, bar) => (bar.views > best.views ? bar : best));
  const named = pointed ?? highest;

  return (
    <figure className="view-chart">
      <figcaption>
        {pointed ? '' : 'Most: '}
        <strong>{viewsOf(named.views)}</strong>, {nameOf(named)}
      </figcaption>
      <div className="view-chart-plot" aria-hidden="true" onPointerLeave={() => setPointed(null)}>
        <span className="view-chart-top">{top.toLocaleString('en-GB')}</span>
        <div className="view-chart-bars">
          {bars.map((bar) => (
            <span
              key={bar.from}
              data-pointed={bar.from === pointed?.from || undefined}
              onPointerEnter={() => setPointed(bar)}
              onPointerDown={() => setPointed(bar)}
            >
              <i style={{ height: `${(bar.views / top) * 100}%` }} />
            </span>
          ))}
        </div>
        <div className="view-chart-dates">
          <span>{formatDay(bars[0].from)}</span>
          <span>{formatDay(bars[bars.length - 1].to)}</span>
        </div>
      </div>
      <details>
        <summary>Show as a table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{bars.length === days.length ? 'Day' : 'Week'}</th>
              <th scope="col">Views</th>
            </tr>
          </thead>
          <tbody>
            {[...bars].reverse().map((bar) => (
              <tr key={bar.from}>
                <th scope="row">{nameOf(bar)}</th>
                <td>{bar.views.toLocaleString('en-GB')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
