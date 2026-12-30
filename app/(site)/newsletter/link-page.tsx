import type { Metadata } from 'next';
import PageHeading from '@/app/components/page-heading';
import styles from './link-page.module.css';
import TokenButton from './token-button';

type Props = {
  title: string;
  explanation: string;
  /** Where the button sends the token. */
  address: string;
  button: string;
  done: string;
  refused: string;
  token: string | string[] | undefined;
};

/** The address has the reader's own token, so it is kept away from search engines and other sites. */
export const linkMetadata = (title: string): Metadata => ({
  title: `${title} — Fadi Al Hazim`,
  robots: { index: false, follow: false },
  referrer: 'same-origin',
});

/** Where a link in a mail leads. Nothing happens before the button, because mail programs open links to check them. */
export default function LinkPage({ title, explanation, token, ...action }: Props) {
  return (
    <section className="page-width page-section">
      <PageHeading label="Newsletter" title={title} />
      {typeof token === 'string' ? (
        <>
          <p className={styles.explanation}>{explanation}</p>
          <TokenButton token={token} {...action} />
        </>
      ) : (
        <p className={styles.explanation}>The address is incomplete. Open the link in the mail again.</p>
      )}
    </section>
  );
}
