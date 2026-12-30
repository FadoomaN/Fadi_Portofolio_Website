import Link from 'next/link';
import { formatDate } from '@/lib/format-date';
import { newestStories, storyAddress, threadAddress, type ThreadSummary } from '@/lib/journey';
import Icon from '@/app/components/icons';
import styles from './thread-preview.module.css';

const STORIES_SHOWN = 3;

/** One thread on the Journey page: what it is about, and its newest stories. */
export default function ThreadPreview({ thread }: { thread: ThreadSummary }) {
  const { slug, title, category, description, image, stories } = thread;
  const address = threadAddress(slug);
  return (
    <article className={styles.preview} id={slug}>
      {image && (
        <Link className={styles.cover} href={address} tabIndex={-1} aria-hidden="true">
          <img src={image.src} alt="" loading="lazy" style={{ objectPosition: `${image.focalX}% ${image.focalY}%` }} />
        </Link>
      )}
      {category && <p className={styles.category}>{category}</p>}
      <h2>
        <Link href={address}>{title}</Link>
      </h2>
      {description && <p className={styles.description}>{description}</p>}
      {stories.length > 0 && (
        <ul className={styles.stories}>
          {newestStories(stories, STORIES_SHOWN).map((story) => (
            <li key={story.id}>
              <Link href={storyAddress(slug, story.slug)}>
                <span>{story.title}</span>
                {story.date && <time dateTime={story.date}>{formatDate(story.date)}</time>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link className={`text-link ${styles.open}`} href={address}>
        {openingText(stories.length)} <Icon name="arrowRight" />
      </Link>
    </article>
  );
}

function openingText(count: number) {
  if (count > STORIES_SHOWN) return `All ${count} stories`;
  return 'Open the thread';
}
