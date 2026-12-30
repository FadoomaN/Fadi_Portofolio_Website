import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { followRedirect, followThreadRedirect } from '@/lib/content-redirects';
import { loadStories, storyAddress, threadAddress, type StorySummary } from '@/lib/journey';
import { getFeedbackSnapshot, getSubthread, getSubthreadPost, getThread } from '@/lib/public-content';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import NeighbourLinks from '../../../neighbour-links';
import PageFeedback from '../../../feedback/page-feedback';
import Story from '../../story';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ threadSlug: string; subthreadSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { threadSlug, subthreadSlug } = await params;
  const thread = await getThread('journey', threadSlug);
  const story = thread && (await getSubthread(thread.id, subthreadSlug));
  if (!story) return { title: 'Journey — Fadi Al Hazim' };
  return sharingMetadata({
    title: story.share_title || story.title,
    within: [thread.title, 'Journey'],
    description: story.share_description || story.description,
    path: storyAddress(thread.slug, story.slug),
    image: { src: story.cover_media_reference ?? thread.cover_media_reference, alt: story.cover_alt },
  });
}

export default async function StoryPage({ params }: Props) {
  const { threadSlug, subthreadSlug } = await params;
  const { thread, story } = await findStory(threadSlug, subthreadSlug);
  const [post, stories] = await Promise.all([getSubthreadPost(story.id), loadStories(thread.id)]);
  const feedback = post && (await getFeedbackSnapshot({ kind: 'story', id: post.id }));
  return (
    <Story
      thread={thread}
      title={story.title}
      description={story.description}
      post={post}
      aside={
        <NeighbourLinks
          label="More from this thread"
          neighbours={neighboursOf(story.id, stories, thread.slug)}
          all={{ title: thread.title, path: threadAddress(thread.slug) }}
        />
      }
    >
      {post && <PageFeedback key={post.id} page={{ kind: 'story', id: post.id }} initialFeedback={feedback} />}
    </Story>
  );
}

/** Finds the story, or sends the visitor on when the thread or the story has a new address. */
async function findStory(threadSlug: string, storySlug: string) {
  const thread = await getThread('journey', threadSlug);
  if (!thread) {
    await followThreadRedirect(threadSlug, `/${encodeURIComponent(storySlug)}`);
    notFound();
  }
  const story = await getSubthread(thread.id, storySlug);
  if (!story) {
    const db = await createServerSupabaseClient();
    await followRedirect(db, 'journey', storySlug, (current) => storyAddress(thread.slug, current), thread.id);
    notFound();
  }
  return { thread, story };
}

/** The stories before and after this one, in the order of the thread. */
function neighboursOf(storyId: string, stories: StorySummary[], threadSlug: string) {
  const position = stories.findIndex((story) => story.id === storyId);
  const around = [
    { direction: 'Previous', story: stories[position - 1] },
    { direction: 'Next', story: stories[position + 1] },
  ];
  return around.flatMap(({ direction, story }) =>
    story ? [{ direction, title: story.title, path: storyAddress(threadSlug, story.slug) }] : [],
  );
}
