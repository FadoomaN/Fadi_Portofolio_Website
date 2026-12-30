'use client';

import PageHeading from '@/app/components/page-heading';
import styles from './error.module.css';

/** Shown inside the header and footer when a page's content could not be read. */
export default function SiteError({ retry }: { retry: () => void }) {
  return (
    <section className="page-width page-section">
      <PageHeading label="Error" title="This page could not be loaded" />
      <p className={styles.explanation}>
        Something went wrong while fetching the content. Please try again in a moment.
      </p>
      <button className="button button-primary" type="button" onClick={retry}>
        Try again
      </button>
    </section>
  );
}
