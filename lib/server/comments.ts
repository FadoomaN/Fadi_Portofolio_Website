import { InputError } from '@/lib/input-error';
import type { AdminDatabase } from './admin-route';
import { INVALID_PAGE, olderThan, splitPage } from './list-cursor';
import { result } from './query';

export const COMMENT_COLUMNS =
  'id,author_name,body,status,seen_at,created_at,threads(title,slug,destination),thread_entries(title,threads(slug),thread_subthreads(slug,title))';
type CommentRow = {
  id: string;
  author_name: string;
  body: string;
  status: string;
  seen_at: string | null;
  created_at: string;
  /** The project or Journey thread. A comment on a story has an entry instead. */
  threads: { title: string; slug: string; destination: 'projects' | 'journey' } | null;
  thread_entries: {
    title: string;
    threads: { slug: string } | null;
    thread_subthreads: { slug: string; title: string } | null;
  } | null;
};

/** Visitors only see published comments. A held one waits until the owner has read it. */
const STATES: Record<string, 'published' | 'held' | 'hidden'> = {
  published: 'published',
  pending: 'held',
  rejected: 'hidden',
};

/** Where a comment was written: a project, a Journey thread or a story in one. */
function pageOf({ threads: page, thread_entries: entry }: CommentRow) {
  if (page) {
    const kind = page.destination === 'projects' ? 'project' : 'thread';
    return { on: kind, title: page.title, path: `/${page.destination}/${page.slug}` };
  }
  const title = entry?.thread_subthreads?.title ?? entry?.title ?? '';
  if (!entry?.threads) return { on: 'story', title, path: null };
  const path = ['/journey', entry.threads.slug, entry.thread_subthreads?.slug].filter(Boolean).join('/');
  return { on: 'story', title, path };
}

/** A comment with the page it belongs to. */
export function presentComment(row: unknown) {
  const comment = row as CommentRow;
  const { id, author_name, body, status, seen_at, created_at } = comment;
  return {
    id,
    author: author_name,
    body,
    state: STATES[status],
    seen: Boolean(seen_at),
    createdAt: created_at,
    ...pageOf(comment),
  };
}

const PAGE = 50;

export async function listComments(db: AdminDatabase, state: string | null, before: string | null) {
  let query = db
    .from('entry_comments')
    .select(COMMENT_COLUMNS)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE + 1);
  if (state) {
    const status = Object.keys(STATES).find((known) => STATES[known] === state);
    if (!status) throw new InputError('Unknown state.');
    query = query.eq('status', status);
  }
  if (before) query = query.or(olderThan(before));
  const answer = await query;
  if (answer.error?.code === '22008') throw INVALID_PAGE;
  const rows = (result(answer) ?? []) as unknown as CommentRow[];
  const { page, next } = splitPage(rows, PAGE);
  return { comments: page.map(presentComment), next };
}
