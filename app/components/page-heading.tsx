import type { ReactNode } from 'react';
import AccentStop from './accent-stop';
import styles from './page-heading.module.css';

type Props = { label: string; title: string; children?: ReactNode };

/** The top of a page: a small label, the title, and room for an action at the other side. */
export default function PageHeading({ label, title, children }: Props) {
  return (
    <div className={styles.heading}>
      <div className={styles.words}>
        <p className={`label ${styles.label}`}>{label}</p>
        <h1 className={styles.title}>
          <AccentStop text={title} />
        </h1>
      </div>
      {children}
    </div>
  );
}
