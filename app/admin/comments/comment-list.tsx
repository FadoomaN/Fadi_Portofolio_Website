'use client';

import { useEffect, useState } from 'react';
import { adminRequest, errorMessage } from '../admin-request';
import DeleteButton from '../components/delete-button';
import { Screen } from '../components/screen';
import Tabs from '../components/tabs';
import { formatMoment, openPath } from '../content/content-kinds';
import { useAction } from '../use-action';
import { Loading } from '../use-loaded';
import { ON, type FeedbackOn } from './feedback-pages';

type Comment = {
  id: string;
  author: string;
  body: string;
  state: 'published' | 'held' | 'hidden';
  seen: boolean;
  createdAt: string;
  /** The kind of page that it stands on. */
  on: FeedbackOn;
  title: string;
  path: string | null;
};
type Page = { comments: Comment[]; next: string | null };
type View = 'all' | Comment['state'];
type Shown = Page & { view: View };

const PATH = '/api/admin/comments';
const VIEWS = [
  ['all', 'All'],
  ['held', 'Waiting'],
  ['published', 'Visible'],
  ['hidden', 'Hidden'],
] as const;

const readPage = (view: View, before = '', signal?: AbortSignal) =>
  adminRequest<Page>(
    `${PATH}?${new URLSearchParams({ ...(view !== 'all' && { state: view }), ...(before && { before }) })}`,
    'The comments could not be loaded.',
    { method: 'GET', signal, expects: 'comments' },
  );

/** A comment that was listed is no longer new the next time. A failure only means that it stays new. */
function markSeen(comments: Comment[]) {
  const ids = comments.filter(({ seen }) => !seen).map(({ id }) => id);
  if (ids.length) adminRequest(PATH, '', { method: 'PATCH', body: { ids, seen: true } }).catch(() => {});
}

const NOTHING: Record<View, string> = {
  all: 'No comments yet.',
  held: 'No comment waits for you.',
  published: 'No comments yet.',
  hidden: 'Nothing is hidden.',
};

export default function CommentList() {
  const [view, setView] = useState<View>('all');
  const [page, setPage] = useState<Shown | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const action = useAction();

  useEffect(() => {
    const request = new AbortController();
    readPage(view, '', request.signal).then(
      (result) => {
        if (!request.signal.aborted) {
          setPage({ ...result, view });
          markSeen(result.comments);
        }
      },
      (reason) => {
        if (!request.signal.aborted) setError(errorMessage(reason));
      },
    );
    return () => request.abort();
  }, [view, attempt]);

  const reload = () => {
    setPage(null);
    setError('');
    setAttempt(attempt + 1);
  };
  /** An answer can come after another tab was chosen. Then it belongs to a list that is no longer shown. */
  const updatePage = (update: (current: Shown) => Shown) =>
    setPage((current) => (current?.view === view ? update(current) : current));
  const loadOlder = () =>
    void action.run(async () => {
      const older = await readPage(view, page!.next!);
      updatePage((current) => ({ ...current, comments: [...current.comments, ...older.comments], next: older.next }));
      markSeen(older.comments);
    });
  const setState = (id: string, state: Comment['state']) =>
    void action.run(async () => {
      await adminRequest(PATH, 'The comment was not changed.', {
        method: 'PATCH',
        body: { ids: [id], state },
        expects: 'comments',
      });
      updatePage((current) => ({
        ...current,
        comments: current.comments.map((comment) => (comment.id === id ? { ...comment, state } : comment)),
      }));
      return state === 'hidden' ? 'Hidden. Visitors no longer see it.' : 'Visitors see the comment.';
    });
  const remove = (id: string) =>
    void action.run(async () => {
      await adminRequest(PATH, 'The comment was not deleted.', { method: 'DELETE', body: { ids: [id] } });
      // Its replies are gone as well, and only the server knows which they were.
      reload();
      return 'Deleted.';
    });

  return (
    <Screen
      title="Comments"
      description="What visitors write under your projects, Journey threads and stories. Hide what should not be public."
      actions={
        <>
          <button type="button" className="admin-button" onClick={() => openPath('/comments/pages')}>
            Likes and comments by page
          </button>
          <button type="button" className="admin-button" onClick={() => openPath('/comments/rules')}>
            Rules
          </button>
        </>
      }
    >
      <div className="content-filters">
        <Tabs
          label="Which comments"
          tabs={VIEWS}
          chosen={view}
          onChoose={(next) => {
            if (next !== view) {
              setPage(null);
              setError('');
              setView(next);
              action.clear();
            }
          }}
        />
      </div>
      {action.error && (
        <p className="content-message is-problem" role="alert">
          {action.error}
        </p>
      )}
      <p className={action.notice ? 'content-message' : 'content-message is-empty'} role="status">
        {action.notice}
      </p>
      {!page && <Loading error={error} retry={reload} />}
      {page?.comments.length === 0 && <p className="content-quiet">{NOTHING[view]}</p>}
      <ul className="admin-comments">
        {page?.comments.map(({ id, author, body, state, seen, createdAt, on, title, path }) => (
          <li key={id}>
            <p>
              <strong>{author}</strong> <time dateTime={createdAt}>{formatMoment(createdAt)}</time>
              {!seen && <em>New</em>}
              {state === 'held' && <em>Waits for you</em>}
              {state === 'hidden' && <em>Hidden</em>}
            </p>
            <p className="admin-message-text">{body}</p>
            <div className="admin-actions">
              {state !== 'published' && (
                <button
                  type="button"
                  className={state === 'held' ? 'admin-button is-primary' : 'admin-button'}
                  disabled={action.busy}
                  onClick={() => setState(id, 'published')}
                >
                  {state === 'held' ? 'Let it through' : 'Show again'}
                </button>
              )}
              {state !== 'hidden' && (
                <button
                  type="button"
                  className="admin-button"
                  disabled={action.busy}
                  onClick={() => setState(id, 'hidden')}
                >
                  Hide
                </button>
              )}
              <DeleteButton
                kind="comment"
                title={author}
                consequence="wrote a comment that is deleted together with the replies to it. This can’t be undone."
                disabled={action.busy}
                onDelete={() => remove(id)}
              />
              {path && (
                <span>
                  {ON[on]}:{' '}
                  <a href={`https://fadialhazim.com${path}`} target="_blank" rel="noreferrer">
                    {title || path}
                  </a>
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      {page?.next && (
        <button type="button" className="admin-button" disabled={action.busy} onClick={loadOlder}>
          Show older comments
        </button>
      )}
    </Screen>
  );
}
