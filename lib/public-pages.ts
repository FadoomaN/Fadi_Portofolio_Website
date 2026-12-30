import { allRows } from './server/query';
import { createServerSupabaseClient } from './supabase/server';

type Page = { path: string; changedAt?: string };
type Parent = { slug: string; destination: 'journey' | 'projects'; status: string };

const FIXED = ['/', '/news', '/about', '/journey', '/projects', '/experiences', '/contact', '/privacy'];

/** Every page that visitors can open, for search engines. */
export async function listPublicPages(): Promise<Page[]> {
  const db = await createServerSupabaseClient();
  const [threads, stories, logs, news] = await Promise.all([
    allRows((first, last) =>
      db.from('threads').select('slug,destination,updated_at').eq('status', 'published').order('id').range(first, last),
    ),
    allRows((first, last) =>
      db
        .from('thread_subthreads')
        .select('slug,updated_at,thread:threads!inner(slug,destination,status)')
        .eq('status', 'published')
        .eq('thread.status', 'published')
        .order('id')
        .range(first, last)
        .overrideTypes<{ slug: string; updated_at: string; thread: Parent }[], { merge: false }>(),
    ),
    allRows((first, last) =>
      db
        .from('project_dev_logs')
        .select('slug,updated_at,project:threads!inner(slug,destination,status)')
        .eq('status', 'published')
        .eq('project.status', 'published')
        .order('id')
        .range(first, last)
        .overrideTypes<{ slug: string; updated_at: string; project: Parent }[], { merge: false }>(),
    ),
    allRows((first, last) =>
      db.from('manual_news').select('slug,updated_at').eq('status', 'published').order('id').range(first, last),
    ),
  ]);
  return [
    ...FIXED.map((path) => ({ path })),
    ...threads.map(({ slug, destination, updated_at }) => ({ path: `/${destination}/${slug}`, changedAt: updated_at })),
    ...stories.map(({ slug, thread, updated_at }) => ({
      path: `/journey/${thread.slug}/${slug}`,
      changedAt: updated_at,
    })),
    ...logs.map(({ slug, project, updated_at }) => ({
      path: `/projects/${project.slug}/devlog/${slug}`,
      changedAt: updated_at,
    })),
    ...news.map(({ slug, updated_at }) => ({ path: `/news/${slug}`, changedAt: updated_at })),
  ];
}
