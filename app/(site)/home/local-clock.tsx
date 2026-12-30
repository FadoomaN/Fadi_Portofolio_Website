'use client';

import { useState, useSyncExternalStore } from 'react';
import styles from './local-clock.module.css';

const SWEDISH_TIME = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Stockholm',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
const ZONE = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', timeZoneName: 'short' });

const BITS = 6;

/** The time in Sweden. A press shows it in binary, one row for the hours, the minutes and the seconds. */
export default function LocalClock() {
  const [isBinary, setIsBinary] = useState(false);
  const second = useSyncExternalStore(everySecond, currentSecond, () => null);
  const now = second === null ? null : new Date(second * 1000);
  const time = now ? SWEDISH_TIME.format(now) : '--:--:--';
  const timeAndZone = now ? `${time} ${zoneName(now)}` : time;

  return (
    <button
      className={styles.clock}
      type="button"
      aria-label={`${timeAndZone}, show it in binary`}
      aria-pressed={isBinary}
      title={isBinary ? `${time} in binary` : 'Local time'}
      onClick={() => setIsBinary(!isBinary)}
    >
      {isBinary && now ? (
        <BinaryTime parts={time.split(':').map(Number)} />
      ) : (
        <time dateTime={now?.toISOString()}>{timeAndZone}</time>
      )}
    </button>
  );
}

function BinaryTime({ parts }: { parts: number[] }) {
  return (
    <span className={styles.rows}>
      {parts.map((value, row) => (
        <span className={styles.row} key={row}>
          {Array.from({ length: BITS }, (_, column) => (
            <i key={column} data-on={Boolean(value & (1 << (BITS - 1 - column))) || undefined} />
          ))}
        </span>
      ))}
    </span>
  );
}

/** CET in the winter and CEST in the summer. */
const zoneName = (date: Date) => ZONE.formatToParts(date).find(({ type }) => type === 'timeZoneName')?.value;

const currentSecond = () => Math.floor(Date.now() / 1000);

function everySecond(onChange: () => void) {
  const timer = window.setInterval(onChange, 1000);
  return () => window.clearInterval(timer);
}
