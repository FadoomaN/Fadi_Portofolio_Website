import type { CSSProperties } from 'react';
import { tabId } from '@/app/components/tabs';
import { FLIP_FLOPS } from './component';
import type { Experience } from './load-experiences';
import { WIRED } from './use-board-layout';
import styles from './small-component.module.css';

type Props = { experience: Experience; position: number; isChosen: boolean; onChoose: () => void };

/** One experience on a board with many. */
export default function SmallComponent({ experience, position, isChosen, onChoose }: Props) {
  return (
    <button
      className={styles.component}
      style={{ '--row': Math.floor(position / 2) } as CSSProperties}
      id={tabId(experience.id)}
      type="button"
      role="tab"
      aria-selected={isChosen}
      aria-controls={experience.id}
      tabIndex={isChosen ? 0 : -1}
      onClick={onChoose}
    >
      <span className={styles.kind} aria-hidden="true">
        {FLIP_FLOPS[position % FLIP_FLOPS.length]}
      </span>
      <strong>{experience.role}</strong>
      <small>{experience.organization}</small>
      <i className={styles.pad} data-wired={WIRED.pad} aria-hidden="true" />
    </button>
  );
}
