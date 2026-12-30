import { CHANGE_TYPES, type Change } from '@/lib/projects';
import styles from './change-list.module.css';

const HEADINGS: Record<Change['type'], string> = {
  added: 'Added',
  changed: 'Changed',
  fixed: 'Fixed',
  removed: 'Removed',
};

/** Everything that changed in a release, in groups. */
export function ChangeGroups({ changes }: { changes: Change[] }) {
  const groups = CHANGE_TYPES.map((type) => ({
    type,
    texts: changes.filter((change) => change.type === type).map((change) => change.text),
  }));
  return (
    <section className={styles.groups} aria-label="What changed">
      {groups
        .filter(({ texts }) => texts.length > 0)
        .map(({ type, texts }) => (
          <div className={styles.group} key={type}>
            <h2>{HEADINGS[type]}</h2>
            <ul>
              {texts.map((text, index) => (
                <li key={index}>{text}</li>
              ))}
            </ul>
          </div>
        ))}
    </section>
  );
}

const SHOWN_IN_THREAD = 4;

/** The first changes in a release, for the list of entries. */
export function ChangeExcerpt({ changes }: { changes: Change[] }) {
  if (!changes.length) return null;
  const hidden = changes.length - SHOWN_IN_THREAD;
  return (
    <ul className={styles.excerpt}>
      {changes.slice(0, SHOWN_IN_THREAD).map(({ type, text }, index) => (
        <li key={index}>
          <b>{HEADINGS[type]}</b> <span>{text}</span>
        </li>
      ))}
      {hidden > 0 && <li className={styles.more}>and {hidden} more</li>}
    </ul>
  );
}
