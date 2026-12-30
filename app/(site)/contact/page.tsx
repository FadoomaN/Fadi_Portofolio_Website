import type { Metadata } from 'next';
import Icon from '@/app/components/icons';
import PageHeading from '@/app/components/page-heading';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { loadPageTexts } from '@/lib/site-settings';
import ContactForm from './contact-form';
import ContactLinks from './contact-links';
import CopperTraces from './copper-traces';
import { loadContactLinks } from './load-contact-links';
import styles from './contact.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { contact: texts } = await loadPageTexts();
  return sharingMetadata({ title: 'Contact', within: [], description: texts.introduction, path: '/contact' });
}

export default async function ContactPage() {
  const [{ contact: texts }, links] = await Promise.all([loadPageTexts(), loadContactLinks()]);
  return (
    <>
      <section className={styles.opening}>
        <CopperTraces />
        <div className={`page-width ${styles.words}`}>
          <PageHeading label={texts.label} title={texts.heading} />
          <p className={styles.introduction}>{texts.introduction}</p>
          <div className={styles.actions}>
            <a className="button button-primary" href="#message">
              <Icon name="mail" />
              Contact form
            </a>
            <ContactLinks links={links} />
          </div>
        </div>
      </section>
      <section className={`page-width ${styles.message}`} id="message" aria-labelledby="message-heading">
        <h2 id="message-heading">{texts.formHeading}</h2>
        <ContactForm sentText={texts.sent} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />
      </section>
    </>
  );
}
