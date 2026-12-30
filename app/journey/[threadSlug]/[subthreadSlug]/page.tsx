import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import SiteHeader from '../../../site-header';
import { getThread, getSubthread, getSubthreadPost, getFeedbackSnapshot } from '@/lib/public-content';
import EntryFeedback from '../../entry-feedback';
import Story from '../../story';
import { threadPath } from '@/lib/content';
import { followRedirect, followThreadRedirect } from '@/lib/content-redirects';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ threadSlug: string; subthreadSlug: string }> };
async function content(params: Props['params']) {
  const { threadSlug, subthreadSlug } = await params;
  const thread = await getThread('journey', threadSlug);
  const subthread = thread ? await getSubthread(thread.id, subthreadSlug) : null;
  return { thread, subthread };
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { thread, subthread } = await content(params);
  if (!thread || !subthread) return { title: 'Journey — Fadi Al Hazim' };
  return sharingMetadata({
    title: subthread.share_title || subthread.title,
    within: [thread.title, 'Journey'],
    description: subthread.share_description || subthread.description,
    path: threadPath(thread, subthread),
    image: { src: subthread.cover_media_reference ?? thread.cover_media_reference, alt: subthread.cover_alt },
  });
}
export default async function SubthreadPage({ params }: Props) {
  const { thread, subthread } = await content(params);
  const { threadSlug, subthreadSlug } = await params;
  if (!thread) {
    await followThreadRedirect(threadSlug, `/${encodeURIComponent(subthreadSlug)}`);
    notFound();
  }
  if (!subthread) {
    await followRedirect(
      await createServerSupabaseClient(),
      'journey',
      subthreadSlug,
      (current) => `/journey/${thread.slug}/${current}`,
      thread.id,
    );
    notFound();
  }
  const post = await getSubthreadPost(subthread.id);
  const feedback = post ? await getFeedbackSnapshot(post.id) : null;
  return (
    <>
      <SiteHeader revealImmediately activeHref="/journey" />
      <main className="journey-canvas journey-subthread-page">
        <Story thread={thread} title={subthread.title} description={subthread.description} post={post}>
          {post && <EntryFeedback key={post.id} entryId={post.id} initialFeedback={feedback} />}
        </Story>
      </main>
    </>
  );
}
