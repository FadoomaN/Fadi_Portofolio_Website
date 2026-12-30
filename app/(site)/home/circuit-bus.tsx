import type { CSSProperties } from 'react';
import styles from './circuit-bus.module.css';

/** Where each track begins. Uneven starts make it look like a real board. */
const STARTS = [5, 118, 0, 180, 50, 5, 0, 104, 144, 0, 57, 195, 0];
const MIDDLE = 6;
const WITH_CURRENT = [1, 4, 6, 9, 11];

const LANES = STARTS.map((start, index) => {
  const distance = Math.abs(index - MIDDLE);
  const direction = Math.sign(index - MIDDLE);
  const y = 32 + index * 10;
  const slope = distance && 32 + distance * 4;
  const bentY = y + direction * slope * 0.28;
  const turn = 398 + distance * 14;
  const joinX = turn + 26.6 + distance * 7.8;
  const joinY = 92 + (index - MIDDLE) * 5.5;
  return {
    start,
    y,
    via: { x: turn - 65, y: bentY },
    path: `M${start} ${y}H${203 + distance * 14}L${203 + distance * 14 + slope} ${bentY}H${turn}L${joinX} ${joinY}H764`,
  };
});

/** Tracks that run from the edge of the page to the board in the middle. The right side is the left one mirrored. */
export default function CircuitBus({ side }: { side: 'left' | 'right' }) {
  return (
    <svg
      className={`${styles.bus} ${styles[side]}`}
      viewBox="0 0 760 184"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      {LANES.map(({ start, y, via, path }) => (
        <g key={y} className={styles.lane}>
          <path d={path} />
          <circle cx={start} cy={y} r="3.5" />
          <circle cx={via.x} cy={via.y} r="2.8" />
        </g>
      ))}
      {WITH_CURRENT.map((index, order) => (
        <path
          key={index}
          className={styles.current}
          d={LANES[index].path}
          pathLength="100"
          style={{ '--delay': `${-0.6 - order * 1.3}s` } as CSSProperties}
        />
      ))}
    </svg>
  );
}
