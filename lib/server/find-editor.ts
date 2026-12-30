import type { AdminDatabase } from './admin-route';
import { result } from './query';

/** Public pages without an item of their own, and where they are edited. */
const FIXED_PAGES: Record<string, string> = {
  '/': '/home',
  '/about': '/about',
  '/contact': '/contact',
  '/experiences': '/career',
  '/journey': '/threads',
  '/projects': '/projects',
  '/news': '/content/news',
};
const OVERVIEW = '/';

type Table = 'threads' | 'thread_subthreads' | 'project_dev_logs' | 'manual_news';

/** The address in the admin where a public page is edited. A page that is not found leads to the overview. */
export async function editorOf(db: AdminDatabase, page: string) {
  if (Object.hasOwn(FIXED_PAGES, page)) return FIXED_PAGES[page];

  const idOf = async (table: Table, columns: Record<string, string>) =>
    result(await db.from(table).select('id').match(columns).maybeSingle())?.id as string | undefined;
  const [, section, slug, ...rest] = page.split('/');
  const child = rest.at(-1);

  switch (section) {
    case 'news': {
      const post = await idOf('manual_news', { slug });
      return post ? `/content/news/${post}` : OVERVIEW;
    }
    case 'projects': {
      const project = await idOf('threads', { destination: 'projects', slug });
      if (!project) return OVERVIEW;
      const log = child && (await idOf('project_dev_logs', { project_id: project, slug: child }));
      return log ? `/content/devlog/${log}` : `/projects/${project}`;
    }
    case 'journey': {
      const thread = await idOf('threads', { destination: 'journey', slug });
      if (!thread) return OVERVIEW;
      const story = child && (await idOf('thread_subthreads', { thread_id: thread, slug: child }));
      return story ? `/content/journey/${story}` : `/threads/${thread}`;
    }
    default:
      return OVERVIEW;
  }
}
