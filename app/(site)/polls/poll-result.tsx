import type { CSSProperties } from 'react';
import type { Poll } from '@/lib/polls';
import styles from './poll-result.module.css';

/** How the votes are spread, as meters that fill up when they appear. */
export default function PollResult({ poll }: { poll: Poll }) {
  return (
    <ul className={styles.result}>
      {poll.choices.map(({ id, label, votes }, index) => {
        const share = poll.total ? (votes ?? 0) / poll.total : 0;
        const isOwn = id === poll.ownChoice;
        return (
          <li key={id} className={isOwn ? styles.own : undefined} style={{ '--row': index } as CSSProperties}>
            <span className={styles.label}>
              {label}
              {isOwn && <small>Your vote</small>}
            </span>
            <strong>{Math.round(share * 100)}%</strong>
            <span className={styles.meter} aria-hidden="true">
              <span style={{ '--share': share } as CSSProperties} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
