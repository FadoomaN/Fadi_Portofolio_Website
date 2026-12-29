import { permanentRedirect } from 'next/navigation';
import type { createServerSupabaseClient } from './supabase/server';

type Database = Awaited<ReturnType<typeof createServerSupabaseClient>>;
const TABLES = { project: 'threads', devlog: 'project_dev_logs', news: 'manual_news' } as const;

/** Sends a visitor from an item's earlier address to its present one. Returns when there is none. */
export async function followRedirect(
  db: Database, kind: keyof typeof TABLES, slug: string, addressOf: (slug: string) => string, projectId?: string,
) {
  const earlier = db.from('content_redirects').select('item_id').eq('kind', kind).eq('slug', slug);
  const { data: redirect } = await (projectId ? earlier.eq('scope', projectId) : earlier).maybeSingle();
  if (!redirect) return;
  const { data: item } = await db.from(TABLES[kind]).select('slug')
    .eq('id', redirect.item_id).eq('status', 'published').maybeSingle();
  if (item) permanentRedirect(addressOf(item.slug));
}
