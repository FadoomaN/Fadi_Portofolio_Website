import type { Metadata } from 'next';
import { loadJourney } from '@/lib/journey';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { loadPageTexts } from '@/lib/site-settings';
import PageHeading from '@/app/components/page-heading';
import ThreadIndex from './thread-index';
import ThreadPreview from './thread-preview';
import styles from './journey.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { journey: texts } = await loadPageTexts();
  return sharingMetadata({ title: 'Journey', within: [], description: texts.introduction, path: '/journey' });
}

export default async function JourneyPage() {
  const [threads, { journey: texts }] = await Promise.all([loadJourney(), loadPageTexts()]);
  return (
    <section className="page-section">
      <div className="page-width">
        <PageHeading label={texts.label} title={texts.heading} />
        {texts.introduction && <p className={styles.introduction}>{texts.introduction}</p>}
        {threads.length ? (
          <div className={styles.threads}>
            <ThreadIndex threads={threads.map(({ slug, title, category }) => ({ slug, title, category }))} />
            <div className={styles.previews}>
              {threads.map((thread) => (
                <ThreadPreview thread={thread} key={thread.id} />
              ))}
            </div>
          </div>
        ) : (
          <p className={styles.empty}>No published threads yet.</p>
        )}
      </div>
    </section>
  );
}
