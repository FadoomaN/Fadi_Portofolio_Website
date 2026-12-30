import Link from 'next/link';
import type { PublicUpdate } from '@/lib/public-updates';
import Icon, { type IconName } from './icons';
import styles from './update-card.module.css';

const KINDS: Record<PublicUpdate['kind'], { label: string; action: string; icon: IconName }> = {
  news: { label: 'News', action: 'Read note', icon: 'book' },
  project: { label: 'Project', action: 'Open project', icon: 'grid' },
  devlog: { label: 'Dev log', action: 'Read log', icon: 'terminal' },
  journey: { label: 'Journey', action: 'Read story', icon: 'book' },
};
const RELEASE = { label: 'Release', action: 'See release', icon: 'code' as IconName };

const DAY = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'Europe/Stockholm',
});
const TIME = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Stockholm',
  timeZoneName: 'short',
});

type Props = { update: PublicUpdate; isPinned?: boolean; headingLevel?: 'h2' | 'h3' };

/** One line of news: when it was, what it is, and where it leads. */
export default function UpdateCard({ update, isPinned = false, headingLevel: Heading = 'h3' }: Props) {
  const kind = update.isRelease ? RELEASE : KINDS[update.kind];
  const happenedAt = new Date(update.happenedAt);
  const details = [
    kind.label,
    update.version,
    update.parent?.title,
    update.event === 'updated' && 'Updated',
    isPinned && 'Pinned',
  ].filter(Boolean);

  return (
    <article className={`reveal ${styles.card}`}>
      <time className={styles.time} dateTime={update.happenedAt}>
        <span>{DAY.format(happenedAt)}</span>
        <small>{TIME.format(happenedAt)}</small>
      </time>
      <div className={styles.words}>
        <p className="label">{details.join(' · ')}</p>
        <Heading>
          <Link href={update.path}>{update.title}</Link>
        </Heading>
        {update.summary && <p className={styles.summary}>{update.summary}</p>}
      </div>
      {/* The title is the link for the keyboard and for screen readers. This one only looks like a button. */}
      <span className={`button ${styles.action}`} aria-hidden="true">
        <Icon name={kind.icon} />
        {kind.action}
      </span>
    </article>
  );
}
