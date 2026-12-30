'use client';

import { useRef } from 'react';
import Processor from '@/app/components/processor';
import BoardWires from './board-wires';
import Component from './component';
import type { Experience } from './load-experiences';
import OutputPanel from './output-panel';
import useBoardLayout, { WIRED } from './use-board-layout';
import styles from './career-board.module.css';

type Props = {
  /** The experiences on the board right now. */
  mounted: Experience[];
  /** How many components fit. The places without one stay empty. */
  sockets: number;
  chosen: Experience;
  onChoose: (experience: Experience) => void;
};

/** The chosen component sends its signal through the processor to the output, where its details are shown. */
export default function CareerBoard({ mounted, sockets, chosen, onChoose }: Props) {
  const board = useRef<HTMLDivElement>(null);
  const layout = useBoardLayout(board);
  const emptySockets = Array.from({ length: sockets - mounted.length }, (_, index) => index);

  return (
    <div className={styles.board} ref={board}>
      {layout && <BoardWires layout={layout} liveLane={mounted.indexOf(chosen)} lanes={mounted.length} />}
      <div className={styles.components} role="tablist" aria-label="Experiences on the board">
        {mounted.map((experience, index) => (
          <Component
            key={experience.id}
            experience={experience}
            position={index}
            isChosen={experience === chosen}
            onChoose={() => onChoose(experience)}
          />
        ))}
        {emptySockets.map((index) => (
          <span key={index} className={styles.emptySocket} role="presentation" />
        ))}
      </div>
      <div className={styles.processor} aria-hidden="true">
        <span key={chosen.id} data-wired={WIRED.processor}>
          <Processor />
        </span>
      </div>
      <OutputPanel mounted={mounted} chosen={chosen} />
    </div>
  );
}
