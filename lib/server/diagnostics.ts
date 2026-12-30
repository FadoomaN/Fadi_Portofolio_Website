import { fillSharedBlocks } from '@/lib/shared-blocks';
import type { AdminDatabase } from './admin-route';
import { addressOf, findBrokenLinks, type Page } from './internal-links';
import { result } from './query';

/** One part of the page. It can fail without taking the others with it. */
async function check<T extends object>(run: () => Promise<T>) {
  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);
  try {
    const found = await run();
    return { ok: true as const, ms: elapsed(), ...found };
  } catch (reason) {
    console.error('Diagnostics failed', reason);
    return { ok: false as const, ms: elapsed() };
  }
}

async function readDatabase(db: AdminDatabase) {
  result(await db.from('site_settings').select('name').limit(1));
  return {};
}

async function readStorage(db: AdminDatabase) {
  result(await db.storage.from('media').list('admin', { limit: 1 }));
  return {};
}

async function readMedia(db: AdminDatabase) {
  const files = result(await db.from('media_assets').select('id,name,alt,bytes')) ?? [];
  return {
    files: files.length,
    bytes: files.reduce((sum, { bytes }) => sum + bytes, 0),
    withoutDescription: files.filter(({ alt }) => !alt).map(({ id, name }) => ({ id, name })),
  };
}

// The job runs every minute, so a few minutes of silence mean that it has stopped.
const LATE = 5 * 60_000;

async function readSchedule(db: AdminDatabase) {
  const lastRunAt = result(await db.rpc('last_schedule_run')) as string | null;
  return { running: Boolean(lastRunAt) && Date.now() - Date.parse(lastRunAt!) < LATE, lastRunAt };
}

async function readLinks(db: AdminDatabase) {
  const published = (table: string, columns: string) =>
    db
      .from(table)
      .select<string, Record<string, unknown>>(columns)
      .eq('status', 'published')
      .then(result)
      // A link in a shared block is broken on every page that shows it.
      .then((rows) => fillSharedBlocks(db, rows ?? []));
  const [threads, stories, entries, logs, news, about, redirects, moved] = await Promise.all([
    published('threads', '*'),
    published('thread_subthreads', '*'),
    published('thread_entries', '*'),
    published('project_dev_logs', '*'),
    published('manual_news', '*'),
    db.from('about_sections').select('heading,body').then(result),
    db.from('content_redirects').select('kind,scope,slug').then(result),
    db.from('thread_redirects').select('slug,thread_id').then(result),
  ]);
  const slugs = new Map(threads.map(({ id, slug }) => [id, String(slug)]));
  const page = (kind: Page['kind'], row: Record<string, unknown>, parent?: unknown): Page => ({
    kind,
    id: String(row.id),
    title: String(row.title),
    content: row,
    address: addressOf(kind, String(row.slug), parent ? slugs.get(parent) : undefined),
  });
  const pages = [
    ...threads.map((row) => page(row.destination === 'projects' ? 'project' : 'thread', row)),
    ...stories.map((row) =>
      page('journey', { ...row, entry: entries.find((entry) => entry.subthread_id === row.id) }, row.thread_id),
    ),
    ...logs.map((row) => page('devlog', row, row.project_id)),
    ...news.map((row) => page('news', row)),
    { kind: 'about' as const, id: null, title: 'About', content: about, address: '/about' },
  ];
  const earlier = [
    ...(redirects ?? []).map(({ kind, scope, slug }) => addressOf(kind, slug, slugs.get(scope))),
    ...(moved ?? []).map(({ slug }) => addressOf('thread', slug)),
  ];
  return { broken: findBrokenLinks(pages, earlier) };
}

export async function runDiagnostics(db: AdminDatabase) {
  const [database, storage, media, links, schedule] = await Promise.all([
    check(() => readDatabase(db)),
    check(() => readStorage(db)),
    check(() => readMedia(db)),
    check(() => readLinks(db)),
    check(() => readSchedule(db)),
  ]);
  return {
    version: process.env.BUILD_COMMIT || null,
    checkedAt: new Date().toISOString(),
    database,
    storage,
    media,
    links,
    schedule,
  };
}
