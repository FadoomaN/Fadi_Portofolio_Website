import type { ReactNode } from 'react';
import Link from 'next/link';
import { safeReference } from '@/lib/content';
import { formatDay, yearOf } from '@/lib/format-date';
import styles from './timeline.module.css';

export type TimelineImage = { src: string; alt: string; focalX: number; focalY: number };

type Props = {
  href: string;
  title: string;
  summary: string;
  date: string | null;
  /** A few words above the title. */
  label?: ReactNode;
  image?: TimelineImage | null;
  /** Draws the entry as a panel with a filled dot. */
  highlighted?: boolean;
  /** What stands beside the summary, such as the changes in a release. */
  children?: ReactNode;
};

export default function TimelineEntry({
  href,
  title,
  summary,
  date,
  label,
  image,
  highlighted = false,
  children,
}: Props) {
  const source = image && safeReference(image.src);
  return (
    <li className={highlighted ? `${styles.entry} ${styles.highlighted}` : styles.entry}>
      {date && (
        <time className={styles.date} dateTime={date}>
          {formatDay(date)} <small>{yearOf(date)}</small>
        </time>
      )}
      <article className={styles.content}>
        <div className={styles.text}>
          {label && <p className={styles.label}>{label}</p>}
          <h3>
            <Link href={href}>{title}</Link>
          </h3>
          {summary && <p className={styles.summary}>{summary}</p>}
        </div>
        {children && <div className={styles.details}>{children}</div>}
        {image && source && (
          <img
            className={styles.image}
            src={source}
            alt=""
            loading="lazy"
            style={{ objectPosition: `${image.focalX}% ${image.focalY}%` }}
          />
        )}
      </article>
    </li>
  );
}
