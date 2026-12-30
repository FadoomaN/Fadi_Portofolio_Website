import { createServerSupabaseClient } from './supabase/server';

export type SearchEntry = { title: string; kind: string; path: string };

/** More than this site is likely to hold, and little enough to send at once. */
const MAX_ROWS = 1000;

type Db = Awaited<ReturnType<typeof createServerSupabaseClient>>;
type Row = { title: string; slug: string };
type Thread = Row & { destination: 'journey' | 'projects' };
type Entry = Row & { threads: { slug: string } | null };

/** Everything a visitor can open by its title. The database leaves out what is not public. */
export async function loadSearchEntries(): Promise<SearchEntry[]> {
  const db = await createServerSupabaseClient();
  const [threads, devLogs, stories, news] = await Promise.all([
    readPublished<Thread>(db, 'threads', 'title,slug,destination'),
    readPublished<Entry>(db, 'project_dev_logs', 'title,slug,threads(slug)'),
    readPublished<Entry>(db, 'thread_subthreads', 'title,slug,threads(slug)'),
    readPublished<Row>(db, 'manual_news', 'title,slug'),
  ]);
  return [
    ...threads.map(({ title, slug, destination }) => ({
      title,
      kind: destination === 'projects' ? 'Project' : 'Journey',
      path: `/${destination}/${slug}`,
    })),
    ...withinThread(devLogs, 'Dev log', (thread, slug) => `/projects/${thread}/devlog/${slug}`),
    ...withinThread(stories, 'Story', (thread, slug) => `/journey/${thread}/${slug}`),
    ...news.map(({ title, slug }) => ({ title, kind: 'News', path: `/news/${slug}` })),
  ];
}

async function readPublished<T>(db: Db, table: string, columns: string) {
  const { data, error } = await db
    .from(table)
    .select(columns)
    .eq('status', 'published')
    .order('updated_at', { ascending: false })
    .limit(MAX_ROWS);
  if (error) throw new Error('The search entries could not be loaded.');
  return data as T[];
}

function withinThread(entries: Entry[], kind: string, pathOf: (thread: string, slug: string) => string) {
  return entries.flatMap(({ title, slug, threads }) =>
    threads ? [{ title, kind, path: pathOf(threads.slug, slug) }] : [],
  );
}
