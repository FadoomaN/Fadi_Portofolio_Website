import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { isAdminHost } from '@/lib/hosts';
import PageHeading from './components/page-heading';
import styles from './not-found.module.css';
import SiteShell from './shell/site-shell';

export const metadata: Metadata = { title: 'Page not found — Fadi Al Hazim' };

export default async function NotFound() {
  const hostname = (await headers()).get('host') ?? '';
  // The website's pages are not on the admin's address, so its navigation would lead nowhere there.
  if (isAdminHost(hostname)) {
    return (
      <main className={styles.admin}>
        <h1>This page does not exist.</h1>
        <Link href="/">Go to the overview</Link>
      </main>
    );
  }
  return (
    <SiteShell>
      <section className="page-width page-section">
        <PageHeading label="404" title="Nothing is connected here" />
        <p className={styles.explanation}>The address may be misspelled, or the page has moved or been taken down.</p>
        <Link className="button button-primary" href="/">
          Go to the home page
        </Link>
      </section>
    </SiteShell>
  );
}
