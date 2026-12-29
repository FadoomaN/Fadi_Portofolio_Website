import type { ReactNode } from 'react';

type Cover = { src: string; alt: string; focalX: number; focalY: number };
type Props = { title: string; publishedAt: string; cover: Cover | null; children: ReactNode };

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Europe/Stockholm',
  }).format(new Date(value));

/** One news post, as visitors see it and as the admin preview shows it. */
export default function NewsArticle({ title, publishedAt, cover, children }: Props) {
  return (
    <>
      <header className="news-detail-header">
        <p>NEWS / {formatDate(publishedAt)} CET</p>
        <h1>{title}</h1>
        <span className="news-detail-divider" aria-hidden="true" />
      </header>
      {cover && (
        <figure>
          <img src={cover.src} alt={cover.alt} style={{ objectPosition: `${cover.focalX}% ${cover.focalY}%` }} />
        </figure>
      )}
      <div className="news-detail-body">{children}</div>
    </>
  );
}
