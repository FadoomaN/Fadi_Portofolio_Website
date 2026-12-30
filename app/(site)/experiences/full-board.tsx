'use client';

import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import Processor from '@/app/components/processor';
import { tabId } from '@/app/components/tabs';
import BoardWires from './board-wires';
import { drawFullBoard } from './full-board-wires';
import type { Experience } from './load-experiences';
import OutputPanel from './output-panel';
import SmallComponent from './small-component';
import surface from './board-surface.module.css';
import useBoardLayout, { WIRED } from './use-board-layout';
import styles from './full-board.module.css';

type Props = {
  experiences: Experience[];
  chosen: Experience;
  onChoose: (experience: Experience) => void;
  /** How many components stand beside each other, where there is room. */
  columns: number;
};

/** Every experience at once, as smaller components. On a small screen, the details open under the chosen one. */
export default function FullBoard({ experiences, chosen, onChoose, columns }: Props) {
  const board = useRef<HTMLDivElement>(null);
  const arrangement = [chosen, ...experiences].map(({ id }) => id).join();
  const layout = useBoardLayout(board, arrangement);
  const drawing = layout && layout.pads.length === experiences.length ? drawFullBoard(layout) : null;
  const chosenIndex = experiences.indexOf(chosen);
  const keepInPlace = useScrollKeeper(chosen);

  const choose = (experience: Experience) => {
    if (experience === chosen) return;
    keepInPlace(tabId(experience.id));
    onChoose(experience);
  };

  return (
    <div className={`${surface.surface} ${styles.board}`} data-columns={columns} ref={board}>
      {drawing && (
        <BoardWires
          width={layout!.width}
          height={layout!.height}
          fillings={drawing.fillings}
          copper={drawing.copper}
          live={drawing.lanes[chosenIndex]}
        />
      )}
      <div className={styles.components} role="tablist" aria-label="Experiences on the board">
        {experiences.map((experience, index) => (
          <SmallComponent
            key={experience.id}
            experience={experience}
            position={index}
            isChosen={experience === chosen}
            onChoose={() => choose(experience)}
          />
        ))}
      </div>
      <div className={styles.processor} aria-hidden="true">
        <span key={chosen.id} data-wired={WIRED.processor}>
          <Processor />
        </span>
      </div>
      <div className={styles.output} style={{ '--row': Math.floor(chosenIndex / 2) } as CSSProperties}>
        <OutputPanel experiences={experiences} chosen={chosen} />
      </div>
    </div>
  );
}

/** Details that close above the chosen component would move it away from the finger. This scrolls along instead. */
function useScrollKeeper(chosen: Experience) {
  const kept = useRef<{ id: string; top: number } | null>(null);
  const topOf = (id: string) => document.getElementById(id)!.getBoundingClientRect().top;

  useLayoutEffect(() => {
    if (!kept.current) return;
    const { id, top } = kept.current;
    kept.current = null;
    window.scrollBy({ top: topOf(id) - top, behavior: 'instant' });
  }, [chosen]);

  return (id: string) => {
    kept.current = { id, top: topOf(id) };
  };
}
