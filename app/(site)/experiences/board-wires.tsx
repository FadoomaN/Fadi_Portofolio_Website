import type { Filling, Lane } from './wires';
import styles from './board-wires.module.css';

type Props = {
  width: number;
  height: number;
  fillings: Filling[];
  /** Every wire that is part of the circuit, with or without current. */
  copper: string[];
  /** The way from the chosen component to the processor, and on to the output. */
  live: Lane;
};

/** The copper of the board. Current runs through the lane of the chosen component. */
export default function BoardWires({ width, height, fillings, copper, live }: Props) {
  return (
    <svg className={styles.wires} viewBox={`0 0 ${width} ${height}`} fill="none" aria-hidden="true">
      <g className={styles.fillings}>
        {fillings.map(({ path, holes }) => (
          <g key={path}>
            <path d={path} />
            {holes.map(({ x, y }) => (
              <circle key={`${x} ${y}`} cx={x} cy={y} r="2.3" />
            ))}
          </g>
        ))}
      </g>
      <g className={styles.copper}>
        {copper.map((path) => (
          <path key={path} d={path} />
        ))}
      </g>
      <g key={live.input}>
        <Current path={live.input} />
        <g className={styles.output}>
          <Current path={live.output} />
        </g>
      </g>
    </svg>
  );
}

function Current({ path }: { path: string }) {
  return (
    <>
      <path className={styles.current} d={path} pathLength="100" />
      <path className={styles.pulse} d={path} pathLength="100" />
    </>
  );
}
