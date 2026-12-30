import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import type { Entry, EntryMedia } from '@/lib/content';
import { documentToBlocks } from '@/lib/content-document';
import CircuitDivider from '@/app/circuit-divider';
import ProjectBlocks from '../projects/project-blocks';
import RichTextRenderer from '@/app/rich-text-renderer';
import { SubthreadMedia } from './subthread-content';

type Post = Pick<Entry, 'document' | 'content' | 'thread_media'>;
type Props = {
  thread: { title: string; slug: string };
  title: string;
  description: string;
  post: Post | null;
  /** Reactions and comments. */
  children?: ReactNode;
};

/** An image at the start of the text is the story's lead image. */
function storyContent(post: Post | null): { media: EntryMedia[]; style?: CSSProperties; text: ReactNode } {
  if (!post?.document) {
    return {
      media: post?.thread_media ?? [],
      text: post?.content ? <RichTextRenderer value={post.content} fallback={post.content} /> : null,
    };
  }
  const [first, ...rest] = documentToBlocks(post.document, { headingBlocks: false });
  const lead = first?.type === 'image' ? first.data : null;
  const blocks = lead ? rest : [first, ...rest].filter(Boolean);
  return {
    media: lead
      ? [
          {
            media_type: 'image',
            media_reference: String(lead.mediaReference),
            media_alt: String(lead.alt ?? ''),
            caption: String(lead.caption ?? ''),
            media_shape: 'landscape',
            media_position: 'right',
            sort_order: 0,
          },
        ]
      : [],
    style: lead
      ? {
          objectFit: lead.fit === 'cover' ? 'cover' : 'contain',
          objectPosition: `${Number(lead.positionX)}% ${Number(lead.positionY)}%`,
        }
      : undefined,
    text: blocks.length ? <ProjectBlocks blocks={blocks} repository={null} plain /> : null,
  };
}

/** A journey story as visitors see it. The admin preview shows the same. */
export default function Story({ thread, title, description, post, children }: Props) {
  const { media, style, text } = storyContent(post);
  return (
    <section className="journey-frame" aria-labelledby="subthread-title">
      <header className="journey-subthread-intro">
        <nav className="journey-breadcrumb" aria-label="Journey path">
          <Link href="/journey">JOURNEY</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/journey/${thread.slug}`}>{thread.title}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>
        <h1 id="subthread-title">{title}</h1>
        {description && <p>{description}</p>}
      </header>
      <CircuitDivider />
      <div className={`journey-subthread-content${media.length ? ' has-media' : ' is-article'}`}>
        {media.map((item, index) => (
          <SubthreadMedia key={item.id ?? index} media={item} style={style} />
        ))}
        {text && <article className="journey-article-body">{text}</article>}
        {children}
      </div>
    </section>
  );
}
