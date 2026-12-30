import type { PageTexts } from '@/lib/page-texts';
import { newsletterReady } from '@/lib/server/newsletter-subscription';
import AccentStop from './accent-stop';
import NewsletterForm from './newsletter-form';
import styles from './newsletter.module.css';

/** Lets visitors ask for the news by mail. Nothing is shown until the server can send it. */
export default function Newsletter({ texts }: { texts: PageTexts['newsletter'] }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!siteKey || !newsletterReady()) return null;
  return (
    <section className={styles.newsletter} aria-labelledby="newsletter-heading">
      <div>
        <h2 className={styles.heading} id="newsletter-heading">
          <AccentStop text={texts.heading} />
        </h2>
        <p className={styles.introduction}>{texts.introduction}</p>
      </div>
      <NewsletterForm siteKey={siteKey} />
    </section>
  );
}
