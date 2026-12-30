import type { Metadata } from 'next';
import Icon from '@/app/components/icons';
import Newsletter from '@/app/components/newsletter';
import PageHeading from '@/app/components/page-heading';
import UpdateCard from '@/app/components/update-card';
import { validPage } from '@/lib/page-number';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { loadPageTexts } from '@/lib/site-settings';
import Pagination from '../projects/pagination';
import { loadNewsPage } from './load-news';
import styles from './news.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { news: texts } = await loadPageTexts();
  return sharingMetadata({ title: 'News', within: [], description: texts.introduction, path: '/news' });
}

type Props = { searchParams: Promise<{ page?: string }> };

/** Every news post, also the ones that no longer fit on the home page. */
export default async function NewsArchive({ searchParams }: Props) {
  const page = validPage((await searchParams).page);
  const [{ news: texts, newsletter }, { updates, pages }] = await Promise.all([loadPageTexts(), loadNewsPage(page)]);
  return (
    <section className="page-width page-section">
      <PageHeading label={texts.label} title={texts.heading}>
        <a className="text-link" href="/feed.xml">
          <Icon name="link" /> Follow by RSS
        </a>
      </PageHeading>
      <p className={styles.introduction}>{texts.introduction}</p>
      {updates.length === 0 && <p className={styles.empty}>There is no news here yet.</p>}
      <div className={styles.list}>
        {updates.map((update) => (
          <UpdateCard key={update.id} update={update} headingLevel="h2" />
        ))}
      </div>
      <Pagination address="/news" page={page} pages={pages} />
      <Newsletter texts={newsletter} />
    </section>
  );
}
