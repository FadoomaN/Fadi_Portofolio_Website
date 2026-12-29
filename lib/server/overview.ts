import type { AdminDatabase } from './admin-route';
import { listItems } from './content-items';
import { result } from './query';

type Address = { slug: string; title: string } | null;
type CommentRow = {
  id: string; author_name: string; body: string; created_at: string;
  thread_entries: { title: string; threads: Address; thread_subthreads: Address } | null;
};

/** What needs the owner's attention. Every number is counted in the database. */
export async function loadOverview(db: AdminDatabase) {
  const [items, messages, comments] = await Promise.all([
    listItems(db, { kind: null, state: null, query: '' }),
    db.from('contact_messages').select('id,name,subject,created_at', { count: 'exact' })
      .eq('status', 'new').order('created_at', { ascending: false }).limit(5),
    db.from('entry_comments')
      .select('id,author_name,body,created_at,thread_entries(title,threads(slug,title),thread_subthreads(slug,title))', { count: 'exact' })
      .is('seen_at', null).eq('status', 'published').order('created_at', { ascending: false }).limit(5),
  ]);
  return {
    changes: items.filter(({ state }) => state === 'draft' || state === 'changed'),
    recent: items.slice(0, 8),
    messages: {
      unread: messages.count ?? 0,
      latest: (result(messages) ?? []).map(({ created_at, ...message }) => ({ ...message, createdAt: created_at })),
    },
    comments: {
      unseen: comments.count ?? 0,
      latest: ((result(comments) ?? []) as unknown as CommentRow[]).map(({ id, author_name, body, created_at, thread_entries: entry }) => ({
        id, author: author_name, body, createdAt: created_at,
        title: entry?.thread_subthreads?.title ?? entry?.title ?? '',
        path: entry?.threads
          ? ['/journey', entry.threads.slug, entry.thread_subthreads?.slug].filter(Boolean).join('/')
          : null,
      })),
    },
  };
}
