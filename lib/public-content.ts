import { cache } from 'react';
import { cookies } from 'next/headers';
import { createServerSupabaseClient } from './supabase/server';
import { fillSharedBlocks } from './shared-blocks';
import { isUuid } from './uuid';
import { feedbackSettings } from './server/form-checks';
import { FEEDBACK_COOKIE } from './server/public-form';
import type { Entry, Feedback, FeedbackPage, Subthread, Thread } from './content';

export const getThread = cache(async (destination: 'journey' | 'projects', slug: string) => {
  const db = await createServerSupabaseClient();
  const { data, error } = await db
    .from('threads')
    .select('*')
    .eq('destination', destination)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw new Error('Content is temporarily unavailable.');
  return data as Thread | null;
});
export const getSubthreads = cache(async (threadId: string) => {
  const db = await createServerSupabaseClient();
  const { data, error } = await db
    .from('thread_subthreads')
    .select('*')
    .eq('thread_id', threadId)
    .eq('status', 'published')
    .order('sort_order')
    .order('id');
  if (error) throw new Error('Subthreads are temporarily unavailable.');
  return (data ?? []) as Subthread[];
});
export const getSubthread = cache(async (threadId: string, slug: string) => {
  const db = await createServerSupabaseClient();
  const { data, error } = await db
    .from('thread_subthreads')
    .select('*')
    .eq('thread_id', threadId)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw new Error('Subthread is temporarily unavailable.');
  return data as Subthread | null;
});
export async function getSubthreadPost(subthreadId: string) {
  const db = await createServerSupabaseClient();
  const { data, error } = await db
    .from('thread_entries')
    .select('*, thread_media(*)')
    .eq('subthread_id', subthreadId)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw new Error('Subthread content is temporarily unavailable.');
  const post = data as Entry | null;
  if (!post) return null;
  const [filled] = await fillSharedBlocks(db, [post]);
  return filled;
}
export async function getFeedbackSnapshot({ kind, id }: FeedbackPage): Promise<Feedback | null> {
  const db = await createServerSupabaseClient();
  const visitor = (await cookies()).get(FEEDBACK_COOKIE)?.value;
  const { data, error } = await db.rpc('page_feedback', {
    p_kind: kind,
    p_id: id,
    p_visitor: isUuid(visitor) ? visitor : null,
  });
  if (error || !data) return null;
  return { ...data, ...feedbackSettings() } as Feedback;
}
