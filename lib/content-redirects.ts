import { permanentRedirect } from 'next/navigation';
import { createServerSupabaseClient } from './supabase/server';

type Database = Awaited<ReturnType<typeof createServerSupabaseClient>>;
const TABLES = {
  journey: 'thread_subthreads',
  project: 'threads',
  devlog: 'project_dev_logs',
  news: 'manual_news',
} as const;

/** Sends a visitor from an item's earlier address to its present one. Returns when there is none. */
export async function followRedirect(
  db: Database,
  kind: keyof typeof TABLES,
  slug: string,
  addressOf: (slug: string) => string,
  scope?: string,
) {
  const earlier = db.from('content_redirects').select('item_id').eq('kind', kind).eq('slug', slug);
  const { data: redirect } = await (scope ? earlier.eq('scope', scope) : earlier).maybeSingle();
  if (!redirect) return;
  const { data: item } = await db
    .from(TABLES[kind])
    .select('slug')
    .eq('id', redirect.item_id)
    .eq('status', 'published')
    .maybeSingle();
  if (item) permanentRedirect(addressOf(item.slug));
}

/** Sends a visitor from a thread's earlier address to its present one, with the rest of the path. */
export async function followThreadRedirect(slug: string, rest = '') {
  const db = await createServerSupabaseClient();
  const { data: redirect } = await db.from('thread_redirects').select('thread_id').eq('slug', slug).maybeSingle();
  if (!redirect) return;
  const { data: thread } = await db
    .from('threads')
    .select('slug')
    .eq('id', redirect.thread_id)
    .eq('status', 'published')
    .maybeSingle();
  if (thread) permanentRedirect(`/journey/${thread.slug}${rest}`);
}
