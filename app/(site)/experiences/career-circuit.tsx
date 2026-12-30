'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import PageHeading from '@/app/components/page-heading';
import { tabId } from '@/app/components/tabs';
import { filterContent } from '@/lib/filter-content';
import type { PageTexts } from '@/lib/page-texts';
import CareerBoard from './career-board';
import CareerSearch from './career-search';
import FullBoard from './full-board';
import type { Experience } from './load-experiences';
import { nextComponent, shownColumns } from './next-component';
import StepButtons from './step-buttons';
import styles from './career-circuit.module.css';

/** So many fit as large components, each with a wire of its own. */
const LARGE_COMPONENTS = 4;
/** With more than this, searching is faster than looking. */
const ENOUGH_TO_SEARCH = 12;

type Props = { texts: PageTexts['experiences']; experiences: Experience[] };

/** Every experience on one board. The more there are, the smaller the components. */
export default function CareerCircuit({ texts, experiences }: Props) {
  const [chosenId, setChosenId] = useState(experiences[0].id);
  const [query, setQuery] = useState('');
  const isFocusWanted = useRef(false);

  const isLarge = experiences.length <= LARGE_COMPONENTS;
  const shown = findExperiences(experiences, query);
  const chosen = shown.find(({ id }) => id === chosenId) ?? shown[0];
  const choose = ({ id }: Experience) => setChosenId(id);

  useEffect(() => {
    if (!isFocusWanted.current) return;
    isFocusWanted.current = false;
    document.getElementById(tabId(chosenId))?.focus();
  }, [chosenId]);

  const step = (distance: number) => {
    const next = (shown.indexOf(chosen) + distance + shown.length) % shown.length;
    choose(shown[next]);
  };

  const moveWithKeys = (event: KeyboardEvent<HTMLElement>) => {
    if (!(event.target as HTMLElement).matches('[role="tab"]')) return;
    const columns = shownColumns(event.currentTarget);
    const next = nextComponent(event.key, shown.indexOf(chosen), shown.length, columns);
    if (next === null) return;
    event.preventDefault();
    isFocusWanted.current = shown[next] !== chosen;
    choose(shown[next]);
  };

  return (
    <>
      <PageHeading label={texts.label} title={texts.heading}>
        {chosen && (
          <div className={isLarge ? undefined : styles.besideBoard}>
            <StepButtons position={experiences.indexOf(chosen) + 1} count={experiences.length} onStep={step} />
          </div>
        )}
      </PageHeading>
      {texts.introduction && <p className={styles.introduction}>{texts.introduction}</p>}
      {experiences.length > ENOUGH_TO_SEARCH && (
        <CareerSearch query={query} onChange={setQuery} found={shown.length} count={experiences.length} />
      )}
      <div className={styles.board} onKeyDown={moveWithKeys}>
        {!chosen && <p>No experience matches your search.</p>}
        {chosen && isLarge && <CareerBoard experiences={shown} chosen={chosen} onChoose={choose} />}
        {chosen && !isLarge && (
          <FullBoard experiences={shown} chosen={chosen} onChoose={choose} columns={columnsFor(experiences.length)} />
        )}
      </div>
    </>
  );
}

/** Keeps the board about as high as a screen. */
function columnsFor(count: number) {
  if (count <= 12) return 2;
  return count <= 21 ? 3 : 4;
}

const findExperiences = (experiences: Experience[], query: string) =>
  filterContent(experiences, query, ({ role, organization, period, details }) => [
    role,
    organization,
    period,
    ...details,
  ]);
