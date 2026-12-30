import { cache } from 'react';
import { safeReference } from './content';
import { createServerSupabaseClient } from './supabase/server';

type Picture = { src: string; alt: string; focalX: number; focalY: number };

/** A subthread as the lists show it: one story in a thread. */
export type StorySummary = {
  id: string;
  slug: string;
  title: string;
  description: string;
  date: string | null;
  image: Picture | null;
};

export type ThreadSummary = {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  image: Picture | null;
  stories: StorySummary[];
};

type Cover = { cover_media_reference: string | null; cover_position_x: number; cover_position_y: number };
type StoryRow = Cover & {
  id: string;
  slug: string;
  title: string;
  description: string;
  thread_entries: { published_on: string }[];
};
type ThreadRow = Cover & {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  thread_subthreads: StoryRow[];
};

const UNAVAILABLE = 'Journey is temporarily unavailable.';
const COVER_COLUMNS = 'cover_media_reference,cover_position_x,cover_position_y';
const STORY_COLUMNS = `id,slug,title,description,${COVER_COLUMNS},thread_entries(published_on)`;

export const threadAddress = (thread: string) => `/journey/${thread}`;
export const storyAddress = (thread: string, story: string) => `/journey/${thread}/${story}`;

/** Every published thread with its published stories, in the owner's order. */
export async function loadJourney(): Promise<ThreadSummary[]> {
  const db = await createServerSupabaseClient();
  const { data, error } = await db
    .from('threads')
    .select(`id,slug,title,category,description,${COVER_COLUMNS},thread_subthreads(${STORY_COLUMNS})`)
    .eq('destination', 'journey')
    .eq('status', 'published')
    .eq('thread_subthreads.status', 'published')
    .eq('thread_subthreads.thread_entries.status', 'published')
    .order('featured', { ascending: false })
    .order('sort_order')
    .order('id')
    .order('sort_order', { referencedTable: 'thread_subthreads' })
    .order('id', { referencedTable: 'thread_subthreads' });
  if (error) throw new Error(UNAVAILABLE);
  return (data as unknown as ThreadRow[]).map(({ thread_subthreads: stories, ...thread }) => ({
    id: thread.id,
    slug: thread.slug,
    title: thread.title,
    category: thread.category,
    description: thread.description,
    image: pictureOf(thread),
    stories: stories.map(toStory),
  }));
}

/** The published stories of one thread, in the owner's order. */
export const loadStories = cache(async (threadId: string): Promise<StorySummary[]> => {
  const db = await createServerSupabaseClient();
  const { data, error } = await db
    .from('thread_subthreads')
    .select(STORY_COLUMNS)
    .eq('thread_id', threadId)
    .eq('status', 'published')
    .eq('thread_entries.status', 'published')
    .order('sort_order')
    .order('id');
  if (error) throw new Error(UNAVAILABLE);
  return (data as unknown as StoryRow[]).map(toStory);
});

function toStory(row: StoryRow): StorySummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    date: row.thread_entries[0]?.published_on ?? null,
    image: pictureOf(row),
  };
}

export function pictureOf(row: Cover): Picture | null {
  const src = safeReference(row.cover_media_reference);
  return src ? { src, alt: '', focalX: row.cover_position_x, focalY: row.cover_position_y } : null;
}

/** The stories with the latest dates first. */
export function newestStories(stories: StorySummary[], count: number) {
  return [...stories].sort((one, other) => (other.date ?? '').localeCompare(one.date ?? '')).slice(0, count);
}
