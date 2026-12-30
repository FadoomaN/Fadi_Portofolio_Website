import { InputError } from '@/lib/input-error';
import { isUuid } from '@/lib/uuid';
import type { AdminDatabase } from './admin-route';
import { result } from './query';

export const COMMENT_COLUMNS =
  'id,author_name,body,status,seen_at,created_at,thread_entries(title,threads(slug),thread_subthreads(slug,title))';
type CommentRow = {
  id: string;
  author_name: string;
  body: string;
  status: string;
  seen_at: string | null;
  created_at: string;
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

/** A comment with the story it belongs to. */
export function presentComment(row: unknown) {
  const { id, author_name, body, status, seen_at, created_at, thread_entries: entry } = row as CommentRow;
  return {
    id,
    author: author_name,
    body,
    state: STATES[status],
    seen: Boolean(seen_at),
    createdAt: created_at,
    title: entry?.thread_subthreads?.title ?? entry?.title ?? '',
    path: entry?.threads
      ? ['/journey', entry.threads.slug, entry.thread_subthreads?.slug].filter(Boolean).join('/')
      : null,
  };
}

const PAGE = 50;
const CURSOR = /^(\d{4}-\d\d-\d\dT[\d:.]+(?:Z|[+-]\d\d:\d\d))_([0-9a-f-]{36})$/;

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
  if (before) {
    const [, createdAt, id] = CURSOR.exec(before) ?? [];
    if (!isUuid(id)) throw new InputError('The page is invalid. Reload the list.');
    query = query.or(`created_at.lt."${createdAt}",and(created_at.eq."${createdAt}",id.lt.${id})`);
  }
  const answer = await query;
  if (answer.error?.code === '22008') throw new InputError('The page is invalid. Reload the list.');
  const rows = (result(answer) ?? []) as unknown as CommentRow[];
  const page = rows.slice(0, PAGE);
  const last = page.at(-1);
  return {
    comments: page.map(presentComment),
    next: rows.length > PAGE && last ? `${last.created_at}_${last.id}` : null,
  };
}

export function readCommentIds({ ids }: Record<string, unknown>) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(isUuid))
    throw new InputError('Choose up to 100 comments.');
  return ids as string[];
}
