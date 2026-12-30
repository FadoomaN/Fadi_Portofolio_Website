import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { followThreadRedirect } from '@/lib/content-redirects';
import { loadStories, pictureOf, threadAddress } from '@/lib/journey';
import { getThread } from '@/lib/public-content';
import { sharingMetadata } from '@/lib/sharing-metadata';
import InnerPage from '../../inner-page';
import StoryList from '../story-list';
import ThreadHeader from '../thread-header';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ threadSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const thread = await getThread('journey', (await params).threadSlug);
  if (!thread) return { title: 'Journey — Fadi Al Hazim' };
  return sharingMetadata({
    title: thread.title,
    within: ['Journey'],
    description: thread.description,
    path: threadAddress(thread.slug),
    image: { src: thread.cover_media_reference },
  });
}

export default async function ThreadPage({ params }: Props) {
  const { threadSlug } = await params;
  const thread = await getThread('journey', threadSlug);
  if (!thread) {
    await followThreadRedirect(threadSlug);
    notFound();
  }
  const stories = await loadStories(thread.id);
  return (
    <InnerPage trail={[{ title: 'Journey', path: '/journey' }]} current={thread.title}>
      <ThreadHeader
        title={thread.title}
        category={thread.category}
        description={thread.description}
        image={pictureOf(thread)}
      />
      <StoryList stories={stories} thread={{ slug: thread.slug, title: thread.title }} />
    </InnerPage>
  );
}
