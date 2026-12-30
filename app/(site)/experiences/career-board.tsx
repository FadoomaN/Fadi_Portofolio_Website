'use client';

import { useRef } from 'react';
import Processor from '@/app/components/processor';
import BoardWires from './board-wires';
import Component from './component';
import type { Experience } from './load-experiences';
import OutputPanel from './output-panel';
import surface from './board-surface.module.css';
import useBoardLayout, { WIRED } from './use-board-layout';
import { drawFillings, drawLanes, type BoardLayout } from './wires';
import styles from './career-board.module.css';

type Props = {
  experiences: Experience[];
  chosen: Experience;
  onChoose: (experience: Experience) => void;
};

/** The chosen component sends its signal through the processor to the output, where its details are shown. */
export default function CareerBoard({ experiences, chosen, onChoose }: Props) {
  const board = useRef<HTMLDivElement>(null);
  const layout = useBoardLayout(board);

  return (
    <div className={`${surface.surface} ${styles.board}`} ref={board}>
      {layout && <Wires layout={layout} chosenIndex={experiences.indexOf(chosen)} />}
      <div className={styles.components} role="tablist" aria-label="Experiences on the board">
        {experiences.map((experience, index) => (
          <Component
            key={experience.id}
            experience={experience}
            position={index}
            isChosen={experience === chosen}
            onChoose={() => onChoose(experience)}
          />
        ))}
      </div>
      <div className={styles.processor} aria-hidden="true">
        <span key={chosen.id} data-wired={WIRED.processor}>
          <Processor />
        </span>
      </div>
      <OutputPanel experiences={experiences} chosen={chosen} />
    </div>
  );
}

function Wires({ layout, chosenIndex }: { layout: BoardLayout; chosenIndex: number }) {
  const lanes = drawLanes(layout);
  return (
    <BoardWires
      width={layout.width}
      height={layout.height}
      fillings={drawFillings(layout)}
      copper={lanes.flatMap(({ input, output }) => [input, output])}
      live={lanes[chosenIndex]}
    />
  );
}
