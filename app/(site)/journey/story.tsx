import type { CSSProperties, ReactNode } from 'react';
import { safeReference, type Entry, type EntryMedia } from '@/lib/content';
import { documentToBlocks } from '@/lib/content-document';
import { formatDate } from '@/lib/format-date';
import ProjectBlocks from '../projects/project-blocks';
import ArticleLayout from '../article-layout';
import InnerPage from '../inner-page';
import styles from './story.module.css';

type Post = Pick<Entry, 'document' | 'content' | 'thread_media'> & { published_on?: string };
type Props = {
  thread: { title: string; slug: string };
  title: string;
  description: string;
  post: Post | null;
  /** Other stories in the thread. */
  aside?: ReactNode;
  /** Reactions and comments. */
  children?: ReactNode;
};

/** A journey story as visitors see it. The admin preview shows the same. */
export default function Story({ thread, title, description, post, aside, children }: Props) {
  return (
    <InnerPage
      trail={[
        { title: 'Journey', path: '/journey' },
        { title: thread.title, path: `/journey/${thread.slug}` },
      ]}
      current={title}
    >
      <ArticleLayout aside={aside}>
        <header className={styles.header}>
          <h1>{title}</h1>
          {post?.published_on && <time dateTime={post.published_on}>{formatDate(post.published_on)}</time>}
          {description && <p>{description}</p>}
        </header>
        {post && <StoryText post={post} />}
        {children}
      </ArticleLayout>
    </InnerPage>
  );
}

/** Stories from before the present editor keep their text and their media apart. */
function StoryText({ post }: { post: Post }) {
  if (post.document) {
    return <ProjectBlocks blocks={documentToBlocks(post.document, { headingBlocks: false })} repository={null} />;
  }
  return (
    <>
      {post.thread_media.map((media, index) => (
        <EarlierMedia media={media} key={media.id ?? index} />
      ))}
      {post.content && <ProjectBlocks blocks={[{ type: 'text', data: { text: post.content } }]} repository={null} />}
    </>
  );
}

const SHAPES: Record<EntryMedia['media_shape'], CSSProperties['aspectRatio']> = {
  portrait: '4 / 5',
  landscape: '16 / 10',
  square: '1',
};

/** Videos stay in the database, but are not shown to visitors for now. */
function EarlierMedia({ media }: { media: EntryMedia }) {
  const source = safeReference(media.media_reference);
  if (!source) return null;
  if (media.media_type === 'link') {
    return (
      <p>
        <a className="text-link" href={source} target="_blank" rel="noopener noreferrer">
          {media.caption || 'Open link'}
        </a>
      </p>
    );
  }
  if (media.media_type !== 'image') return null;
  return (
    <figure className={styles.media}>
      <img
        src={source}
        alt={media.media_alt || media.caption}
        loading="lazy"
        style={{ aspectRatio: SHAPES[media.media_shape] }}
      />
      {media.caption && <figcaption>{media.caption}</figcaption>}
    </figure>
  );
}
