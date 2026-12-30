import type { ReactNode } from 'react';
import styles from './timeline.module.css';

/** A vertical line with one dot for each entry. Projects and journey threads are drawn with it. */
export default function Timeline({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ol className={styles.timeline} aria-label={label}>
      {children}
    </ol>
  );
}
