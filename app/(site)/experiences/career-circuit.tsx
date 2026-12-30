'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import PageHeading from '@/app/components/page-heading';
import { indexForKey, tabId } from '@/app/components/tabs';
import type { PageTexts } from '@/lib/page-texts';
import CareerBoard from './career-board';
import CareerIndex from './career-index';
import type { Experience } from './load-experiences';
import StepButtons from './step-buttons';
import styles from './career-circuit.module.css';

/** More components would make the board higher than a screen, so the others wait on the next boards. */
const SOCKETS = 4;

type Props = { texts: PageTexts['experiences']; experiences: Experience[] };

/** Every experience, four at a time on the board, and all of them in a list that can be opened below. */
export default function CareerCircuit({ texts, experiences }: Props) {
  const [chosenIndex, setChosenIndex] = useState(0);
  const isFocusWanted = useRef(false);
  const count = experiences.length;
  const chosen = experiences[chosenIndex];
  const firstOnBoard = chosenIndex - (chosenIndex % SOCKETS);
  const mounted = experiences.slice(firstOnBoard, firstOnBoard + SOCKETS);

  // The chosen component may be on another board, which exists first after it has been drawn.
  useEffect(() => {
    if (!isFocusWanted.current) return;
    isFocusWanted.current = false;
    document.getElementById(tabId(chosen.id))?.focus({ preventScroll: true });
  }, [chosen]);

  const chooseAndFocus = (index: number) => {
    isFocusWanted.current = true;
    setChosenIndex(index);
  };

  const step = (distance: number) => setChosenIndex((chosenIndex + distance + count) % count);

  const moveWithKeys = (event: KeyboardEvent) => {
    if (!(event.target as HTMLElement).matches('[role="tab"]')) return;
    const next = indexForKey(event.key, chosenIndex, count);
    if (next === null) return;
    event.preventDefault();
    chooseAndFocus(next);
  };

  return (
    <>
      <PageHeading label={texts.label} title={texts.heading}>
        <StepButtons position={chosenIndex + 1} count={count} onStep={step} />
      </PageHeading>
      {texts.introduction && <p className={styles.introduction}>{texts.introduction}</p>}
      <div className={styles.board} id="career-board" onKeyDown={moveWithKeys}>
        <CareerBoard
          mounted={mounted}
          sockets={Math.min(count, SOCKETS)}
          chosen={chosen}
          onChoose={(experience) => setChosenIndex(experiences.indexOf(experience))}
        />
      </div>
      {count > SOCKETS && (
        <CareerIndex
          experiences={experiences}
          chosen={chosen}
          onChoose={(experience) => {
            document.getElementById('career-board')?.scrollIntoView();
            chooseAndFocus(experiences.indexOf(experience));
          }}
        />
      )}
    </>
  );
}
