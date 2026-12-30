import Link from 'next/link';
import AccentStop from '@/app/components/accent-stop';
import Icon from '@/app/components/icons';
import Newsletter from '@/app/components/newsletter';
import UpdateCard from '@/app/components/update-card';
import type { PageTexts } from '@/lib/page-texts';
import type { HomeUpdates } from './load-home';
import styles from './updates.module.css';

type Props = { texts: PageTexts; rightNow: string; updates: HomeUpdates | null };

export default function Updates({ texts: { home: texts, newsletter }, rightNow, updates }: Props) {
  const isEmpty = updates && !updates.pinned.length && !updates.latest.length;
  return (
    <section className={`page-width ${styles.updates}`} id="news" aria-labelledby="updates-heading">
      <div className={styles.top}>
        <h2 id="updates-heading">
          <AccentStop text={texts.updatesHeading} />
        </h2>
        <p>{texts.updatesIntroduction}</p>
      </div>
      {rightNow && (
        <div className={styles.rightNow}>
          <p className="label">Right now</p>
          <p>{rightNow}</p>
        </div>
      )}
      {!updates && <p className={styles.message}>The latest updates could not be loaded. Please try again later.</p>}
      {isEmpty && <p className={styles.message}>No published updates yet.</p>}
      {updates && !isEmpty && (
        <div className={styles.list}>
          {updates.pinned.map((update) => (
            <UpdateCard key={update.id} update={update} isPinned />
          ))}
          {updates.latest.map((update) => (
            <UpdateCard key={update.id} update={update} />
          ))}
        </div>
      )}
      <Link className={`text-link ${styles.archive}`} href="/news">
        All news
        <Icon name="next" />
      </Link>
      <Newsletter texts={newsletter} />
    </section>
  );
}
