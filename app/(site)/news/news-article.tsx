import type { ReactNode } from 'react';
import type { Image } from '@/lib/server/image-input';
import styles from './news-article.module.css';

type Props = { title: string; publishedAt: string; cover: Image | null; actions?: ReactNode; children: ReactNode };

const DAY_AND_TIME = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Europe/Stockholm',
});

/** One news post, as visitors see it and as the admin preview shows it. */
export default function NewsArticle({ title, publishedAt, cover, actions, children }: Props) {
  return (
    <>
      <header className={styles.header}>
        <h1>{title}</h1>
        <p className={styles.details}>
          News · <time dateTime={publishedAt}>{DAY_AND_TIME.format(new Date(publishedAt))}</time>
        </p>
        {actions}
      </header>
      {cover && (
        <img
          className={styles.cover}
          src={cover.src}
          alt={cover.alt}
          style={{ objectPosition: `${cover.focalX}% ${cover.focalY}%` }}
        />
      )}
      {children}
    </>
  );
}
