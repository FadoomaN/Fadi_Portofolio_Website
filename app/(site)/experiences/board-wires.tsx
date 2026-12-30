import { drawFillings, drawLanes, type BoardLayout } from './wires';
import styles from './board-wires.module.css';

type Props = { layout: BoardLayout; liveLane: number; lanes: number };

/** The copper of the board. Current runs through the lane of the chosen component. */
export default function BoardWires({ layout, liveLane, lanes }: Props) {
  return (
    <svg className={styles.wires} viewBox={`0 0 ${layout.width} ${layout.height}`} fill="none" aria-hidden="true">
      <g className={styles.fillings}>
        {drawFillings(layout).map(({ path, holes }) => (
          <g key={path}>
            <path d={path} />
            {holes.map(({ x, y }) => (
              <circle key={`${x} ${y}`} cx={x} cy={y} r="2.3" />
            ))}
          </g>
        ))}
      </g>
      {drawLanes(layout)
        .slice(0, lanes)
        .map(({ input, output }, index) => (
          <g key={index} className={styles.lane} data-live={index === liveLane}>
            <Wire path={input} />
            <Wire path={output} isOutput />
          </g>
        ))}
    </svg>
  );
}

function Wire({ path, isOutput = false }: { path: string; isOutput?: boolean }) {
  return (
    <g className={isOutput ? styles.output : undefined}>
      <path d={path} />
      <path className={styles.current} d={path} pathLength="100" />
      <path className={styles.pulse} d={path} pathLength="100" />
    </g>
  );
}
