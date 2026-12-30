import type { AdminDatabase } from './admin-route';
import type { ContentKind } from './content-snapshot';
import { addressOf } from './internal-links';
import { result } from './query';

type Page = { slug: string; status: string };

/** Stories and dev logs are only shown while the thread or project they belong to is public. */
const READERS: Record<ContentKind, { table: string; columns: string }> = {
  journey: { table: 'thread_subthreads', columns: 'slug,status,parent:threads(slug,status)' },
  project: { table: 'threads', columns: 'slug,status' },
  devlog: { table: 'project_dev_logs', columns: 'slug,status,parent:threads(slug,status)' },
  news: { table: 'manual_news', columns: 'slug,status' },
};

/** Where visitors read an item, or null when they can't. */
export async function publicPathOf(db: AdminDatabase, kind: ContentKind, id: string) {
  const { table, columns } = READERS[kind];
  const page = result(
    await db
      .from(table)
      .select<string, Page & { parent?: Page | null }>(columns)
      .eq('id', id)
      .eq('status', 'published')
      .maybeSingle(),
  );
  if (!page) return null;
  const parent = page.parent?.status === 'published' ? page.parent.slug : undefined;
  return addressOf(kind, page.slug, parent);
}
