import { useState } from 'react';
import Icon from '@/app/components/icons';
import { filterContent } from '@/lib/filter-content';
import type { Experience } from './load-experiences';
import styles from './career-index.module.css';

/** With fewer than this, looking is faster than searching. */
const ENOUGH_TO_SEARCH = 12;

type Props = { experiences: Experience[]; chosen: Experience; onChoose: (experience: Experience) => void };

/** The whole career at a glance. Choosing one mounts it on the board. */
export default function CareerIndex({ experiences, chosen, onChoose }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const found = filterContent(experiences, query, ({ role, organization, period, details }) => [
    role,
    organization,
    period,
    ...details,
  ]);

  return (
    <section className={styles.index} aria-label="All experiences">
      <button
        className={`button button-outline ${styles.toggle}`}
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Icon name={isOpen ? 'close' : 'grid'} />
        {isOpen ? 'Close the list' : `See all ${experiences.length}`}
      </button>
      {isOpen && (
        <div className={styles.content}>
          {experiences.length >= ENOUGH_TO_SEARCH && (
            <label className={styles.search}>
              <Icon name="search" />
              <input
                type="search"
                aria-label="Find an experience"
                placeholder="Role, employer, place or year"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          )}
          <p className={styles.result} role="status">
            {query && `${found.length} of ${experiences.length}`}
          </p>
          <ol className={styles.list}>
            {found.map((experience) => (
              <li key={experience.id}>
                <button type="button" aria-pressed={experience === chosen} onClick={() => onChoose(experience)}>
                  <span className={styles.number}>{String(experiences.indexOf(experience) + 1).padStart(2, '0')}</span>
                  <span className={styles.words}>
                    <strong>{experience.role}</strong>
                    <span>{experience.organization}</span>
                    <small>{experience.period}</small>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
