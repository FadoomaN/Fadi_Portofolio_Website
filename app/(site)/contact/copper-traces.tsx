import styles from './copper-traces.module.css';

const COUNT = 34;
const MIDDLE = (COUNT - 1) / 2;

/** Every fifth trace carries current. */
const isLive = (index: number) => index % 5 === 3;

/** Where trace `index` begins, and how it bends towards the middle of the edge. */
function traceOf(index: number) {
  const x = 85 + ((index * 111) % 292);
  const y = 25 + index * 15;
  const bend = x + 140 + (index % 6) * 12;
  const slope = 12 + Math.abs(MIDDLE - index) * 6;
  const direction = index < MIDDLE ? 1 : -1;
  return { x, y, path: `M${x} ${y}H${bend}l${slope} ${direction * slope}H900` };
}

const TRACES = Array.from({ length: COUNT }, (_, index) => ({ ...traceOf(index), isLive: isLive(index) }));

/** The copper behind the words. It runs together towards the edge of the page. */
export default function CopperTraces() {
  return (
    <svg className={styles.traces} viewBox="0 0 840 540" fill="none" aria-hidden="true">
      {TRACES.map(({ x, y, path, isLive }) => (
        <g key={path} data-live={isLive}>
          <path d={path} />
          <circle cx={x} cy={y} r="3" />
          {isLive && <path className={styles.signal} d={path} pathLength="100" />}
        </g>
      ))}
    </svg>
  );
}
