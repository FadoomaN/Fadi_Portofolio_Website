import Link from 'next/link';
import LooseWire from './loose-wire';
import PageHeading from './page-heading';
import styles from './page-not-found.module.css';

/** What a visitor reads at an address that leads nowhere. The header and footer come from around it. */
export default function PageNotFound() {
  return (
    <section className="page-width page-section">
      <PageHeading label="404" title="Nothing is connected here" />
      <p className={styles.explanation}>The address may be misspelled, or the page has moved or been taken down.</p>
      <Link className="button button-primary" href="/">
        Go to the home page
      </Link>
      <LooseWire />
    </section>
  );
}
