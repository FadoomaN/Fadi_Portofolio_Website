import type { SupabaseClient } from '@supabase/supabase-js';
import { newsExcerpt, newsText } from './news';
import { validPage } from './page-number';
import type { RichTextDocument } from './rich-text';
import type { Image } from './server/image-input';
import { result } from './server/query';
import { fillSharedBlocks } from './shared-blocks';
import { createServerSupabaseClient } from './supabase/server';

export type PublicUpdate = {
  id: string;
  kind: 'project' | 'devlog' | 'journey' | 'news';
  isRelease: boolean;
  version: string | null;
  event: 'published' | 'updated';
  happenedAt: string;
  title: string;
  path: string;
  /** The project or the journey thread it belongs to. */
  parent: { title: string; path: string } | null;
  summary: string;
  image: Image | null;
};
type Stored = PublicUpdate & { document: RichTextDocument | null; body: string | null };
type Choice = { kinds?: PublicUpdate['kind'][]; items?: string[]; limit?: number; page?: number };

const LONGEST_LIST = 50;
const SUMMARY = 200;

const present = ({ document, body, summary, ...update }: Stored): PublicUpdate => ({
  ...update,
  summary: newsExcerpt(newsText({ summary, body: body ?? '', document }), SUMMARY),
});

/** What is new on the site, newest first, with each item once. */
export const loadPublicUpdates = async (choice?: Choice) =>
  readPublicUpdates(await createServerSupabaseClient(), choice);

/** The same for work that no request started. */
export async function readPublicUpdates(db: SupabaseClient, { kinds, items, limit = 10, page = 1 }: Choice = {}) {
  const { updates, total } = result(
    await db.rpc('public_updates', {
      p_kinds: kinds ?? null,
      p_items: items ?? null,
      p_limit: Math.max(1, Math.min(limit, LONGEST_LIST)),
      p_page: validPage(page),
    }),
  ) as { updates: Stored[]; total: number };
  const filled = await fillSharedBlocks(db, updates);
  return { updates: filled.map(present), total };
}

/** What the owner has pinned to the home page, in the owner's order and without what is no longer public. */
export async function loadPinnedUpdates() {
  const db = await createServerSupabaseClient();
  const home = result(await db.from('site_settings').select('value').eq('name', 'home').maybeSingle());
  const items = ((home?.value.pinned ?? []) as { id: string }[]).map(({ id }) => id);
  if (!items.length) return [];
  const { updates } = await loadPublicUpdates({ items, limit: items.length });
  return updates.sort((a, b) => items.indexOf(a.id) - items.indexOf(b.id));
}
