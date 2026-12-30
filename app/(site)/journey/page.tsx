import type { Metadata } from 'next';
import { loadJourney } from '@/lib/journey';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { loadPageTexts } from '@/lib/site-settings';
import { OverviewGrid } from '@/app/components/overview-card';
import PageHeading from '@/app/components/page-heading';
import ThreadCard from './thread-card';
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
          <OverviewGrid>
            {threads.map((thread) => (
              <ThreadCard thread={thread} key={thread.id} />
            ))}
          </OverviewGrid>
        ) : (
          <p className={styles.empty}>No published threads yet.</p>
        )}
      </div>
    </section>
  );
}
