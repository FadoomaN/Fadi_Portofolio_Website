import { tabId } from '@/app/components/tabs';
import type { Experience } from './load-experiences';
import { WIRED } from './use-board-layout';
import styles from './component.module.css';

/** The four kinds of flip-flop, which the site has used for experiences from the start. */
export const FLIP_FLOPS = ['D', 'JK', 'T', 'SR'];

type Props = { experience: Experience; position: number; isChosen: boolean; onChoose: () => void };

/** One experience as a component on the board. */
export default function Component({ experience, position, isChosen, onChoose }: Props) {
  return (
    <button
      className={styles.component}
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
      <span className={styles.words}>
        <strong>{experience.role}</strong>
        <small>{experience.organization}</small>
      </span>
      <i className={styles.pad} data-wired={WIRED.pad} aria-hidden="true" />
    </button>
  );
}
