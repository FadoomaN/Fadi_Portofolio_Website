import { cache } from 'react';
import { loadPublicUpdates } from '@/lib/public-updates';
import type { RichTextDocument } from '@/lib/rich-text';
import { result } from '@/lib/server/query';
import { fillSharedBlocks } from '@/lib/shared-blocks';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type NewsPost = {
  id: string;
  title: string;
  summary: string;
  body: string;
  document: RichTextDocument | null;
  share_title: string;
  share_description: string;
  media_reference: string | null;
  media_alt: string | null;
  media_position_x: number;
  media_position_y: number;
  published_at: string;
};

const COLUMNS =
  'id,title,summary,body,document,share_title,share_description,media_reference,media_alt,media_position_x,media_position_y,published_at';
const NEWS_PER_PAGE = 20;
const OTHER_POSTS = 3;

/** A published post, or null when there is none at this address. */
export const getNewsPost = cache(async (slug: string): Promise<NewsPost | null> => {
  const db = await createServerSupabaseClient();
  const post = result(
    await db.from('manual_news').select(COLUMNS).eq('slug', slug).eq('status', 'published').maybeSingle(),
  ) as NewsPost | null;
  if (!post) return null;
  const [filled] = await fillSharedBlocks(db, [post]);
  return filled;
});

/** One page of the archive, newest first. */
export async function loadNewsPage(page: number) {
  const { updates, total } = await loadPublicUpdates({ kinds: ['news'], limit: NEWS_PER_PAGE, page });
  return { updates, pages: Math.ceil(total / NEWS_PER_PAGE) };
}

/** The newest posts besides the one being read. */
export async function loadOtherNews(id: string) {
  const { updates } = await loadPublicUpdates({ kinds: ['news'], limit: OTHER_POSTS + 1 });
  return updates.filter((update) => update.id !== id).slice(0, OTHER_POSTS);
}
