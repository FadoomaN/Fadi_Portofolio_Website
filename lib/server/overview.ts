import type { AdminDatabase } from './admin-route';
import { COMMENT_COLUMNS, presentComment } from './comments';
import { listItems } from './content-items';
import { result } from './query';

/** What needs the owner's attention. Every number is counted in the database. */
export async function loadOverview(db: AdminDatabase) {
  const [items, messages, comments, answers] = await Promise.all([
    listItems(db, { kind: null, state: null, query: '' }),
    db
      .from('contact_messages')
      .select('id,name,subject,created_at', { count: 'exact' })
      .eq('status', 'new')
      .order('created_at', { ascending: false })
      .limit(5),
    db
      .from('entry_comments')
      .select(COMMENT_COLUMNS, { count: 'exact' })
      .is('seen_at', null)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(5),
    db.from('poll_answers').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ]);
  result(answers);
  return {
    changes: items.filter(({ state }) => state === 'draft' || state === 'changed'),
    recent: items.slice(0, 8),
    messages: {
      unread: messages.count ?? 0,
      latest: (result(messages) ?? []).map(({ created_at, ...message }) => ({ ...message, createdAt: created_at })),
    },
    comments: {
      unseen: comments.count ?? 0,
      latest: (result(comments) ?? []).map(presentComment),
    },
    /** Written answers to questions, which visitors see once the owner lets them through. */
    answers: { waiting: answers.count ?? 0 },
  };
}
