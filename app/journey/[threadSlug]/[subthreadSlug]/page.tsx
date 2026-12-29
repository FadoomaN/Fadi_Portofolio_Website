import type { CSSProperties, ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SiteHeader from '../../../site-header';
import CircuitDivider from '../../../circuit-divider';
import { getThread, getSubthread, getSubthreadPost, getFeedbackSnapshot } from '@/lib/public-content';
import EntryFeedback from '../../entry-feedback';
import { SubthreadMedia } from '../../subthread-content';
import RichTextRenderer from '../../../rich-text-renderer';
import ProjectBlocks from '../../../projects/project-blocks';
import type { Entry, EntryMedia } from '@/lib/content';
import { documentToBlocks } from '@/lib/content-document';
import { followRedirect } from '@/lib/content-redirects';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ threadSlug: string; subthreadSlug: string }> };
async function content(params: Props['params']) {
  const { threadSlug, subthreadSlug } = await params;
  const thread = await getThread('journey',threadSlug);
  const subthread = thread ? await getSubthread(thread.id,subthreadSlug) : null;
  return { thread, subthread };
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { thread, subthread } = await content(params);
  return { title: subthread && thread ? `${subthread.title} — ${thread.title} — Journey — Fadi Al Hazim` : 'Journey — Fadi Al Hazim', description: subthread?.description };
}
/** An image at the start of the text is the story's lead image. */
function storyContent(post: Entry | null): { media: EntryMedia[]; style?: CSSProperties; text: ReactNode } {
  if (!post?.document) {
    return { media: post?.thread_media ?? [], text: post?.content ? <RichTextRenderer value={post.content} fallback={post.content} /> : null };
  }
  const [first, ...rest] = documentToBlocks(post.document, { headingBlocks: false });
  const lead = first?.type === 'image' ? first.data : null;
  const blocks = lead ? rest : [first, ...rest].filter(Boolean);
  return {
    media: lead ? [{
      media_type: 'image', media_reference: String(lead.mediaReference), media_alt: String(lead.alt ?? ''),
      caption: String(lead.caption ?? ''), media_shape: 'landscape', media_position: 'right', sort_order: 0,
    }] : [],
    style: lead ? { objectFit: lead.fit === 'cover' ? 'cover' : 'contain', objectPosition: `${Number(lead.positionX)}% ${Number(lead.positionY)}%` } : undefined,
    text: blocks.length ? <ProjectBlocks blocks={blocks} repository={null} plain /> : null,
  };
}
export default async function SubthreadPage({ params }: Props) {
  const { thread, subthread } = await content(params);
  if (!thread) notFound();
  if (!subthread) {
    const { subthreadSlug } = await params;
    await followRedirect(await createServerSupabaseClient(), 'journey', subthreadSlug, (current) => `/journey/${thread.slug}/${current}`, thread.id);
    notFound();
  }
  const post = await getSubthreadPost(subthread.id);
  const { media, style, text } = storyContent(post);
  const feedback = post ? await getFeedbackSnapshot(post.id) : null;
  return <><SiteHeader revealImmediately activeHref="/journey" /><main className="journey-canvas journey-subthread-page"><section className="journey-frame" aria-labelledby="subthread-title">
    <header className="journey-subthread-intro"><nav className="journey-breadcrumb" aria-label="Journey path"><Link href="/journey">JOURNEY</Link><span aria-hidden="true">/</span><Link href={`/journey/${thread.slug}`}>{thread.title}</Link><span aria-hidden="true">/</span><span aria-current="page">{subthread.title}</span></nav><h1 id="subthread-title">{subthread.title}</h1>{subthread.description&&<p>{subthread.description}</p>}</header>
    <CircuitDivider />
    <div className={`journey-subthread-content${media.length?' has-media':' is-article'}`}>
      {media.map((item,index)=><SubthreadMedia key={item.id??index} media={item} style={style} />)}
      {text&&<article className="journey-article-body">{text}</article>}
      {post&&<EntryFeedback key={post.id} entryId={post.id} initialFeedback={feedback} />}
    </div>
  </section></main></>;
}
