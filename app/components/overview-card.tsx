import Link from 'next/link';
import type { ReactNode } from 'react';
import CardCover, { type CoverPicture } from './card-cover';
import styles from './overview-card.module.css';

type Props = {
  address: string;
  title: string;
  category: string;
  description: string;
  picture: CoverPicture | null;
  /** A small mark beside the category. */
  mark?: ReactNode;
  /** The last lines of the card, such as what happened last. */
  children?: ReactNode;
};

/** A project or a thread among many. The whole card opens it. */
export default function OverviewCard({ address, title, category, description, picture, mark, children }: Props) {
  return (
    <article className={styles.card}>
      <CardCover title={title} picture={picture} />
      <div className={styles.text}>
        {(category || mark) && (
          <p className={styles.category}>
            {category && <span>{category}</span>}
            {mark}
          </p>
        )}
        <h2>
          <Link href={address}>{title}</Link>
        </h2>
        {description && <p className={styles.description}>{description}</p>}
        {children}
      </div>
    </article>
  );
}

/** Fits as many medium-sized cards beside each other as there is room for. */
export function OverviewGrid({ children }: { children: ReactNode }) {
  return <div className={styles.grid}>{children}</div>;
}

/** What happened last, at the bottom of a card. */
export function CardActivity({ children }: { children: ReactNode }) {
  return <div className={styles.activity}>{children}</div>;
}

type LatestProps = { address: string; title: string; date?: { value: string; text: string } };

/** A link to the newest entry. It lies above the link that covers the card. */
export function CardLatest({ address, title, date }: LatestProps) {
  return (
    <Link className={styles.latest} href={address}>
      {date && <time dateTime={date.value}>{date.text}</time>}
      <span>{title}</span>
    </Link>
  );
}
