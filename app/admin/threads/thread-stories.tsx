'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { errorMessage } from '../admin-request';
import { listItems, type ListedItem } from '../content/content-api';
import { openNew } from '../content/content-kinds';
import { ItemRows } from '../content/item-rows';
import { confirmDiscard } from '../unsaved-changes';

/** The stories of one thread. What follows them is shown when their number is known. */
export default function ThreadStories({
  threadId,
  children,
}: {
  threadId: string;
  children: (count: number) => ReactNode;
}) {
  const [stories, setStories] = useState<ListedItem[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    listItems('kind=journey', request.signal).then(
      ({ items }) => {
        setError('');
        setStories(items.filter((item) => item.threadId === threadId));
      },
      (reason) => {
        if (!request.signal.aborted) setError(errorMessage(reason));
      },
    );
    return () => request.abort();
  }, [threadId, attempt]);

  return (
    <>
      <section className="thread-stories" aria-label="Stories">
        <header>
          <h2>Stories</h2>
          <button
            type="button"
            className="admin-button"
            onClick={() => {
              if (confirmDiscard()) openNew('journey', { threadId });
            }}
          >
            New story
          </button>
        </header>
        {error && (
          <div className="content-message is-problem" role="alert">
            <p>{error}</p>
            <button type="button" className="admin-button" onClick={() => setAttempt(attempt + 1)}>
              Try again
            </button>
          </div>
        )}
        {!stories && !error && (
          <p className="content-quiet" role="status">
            Loading…
          </p>
        )}
        {stories && (stories.length ? <ItemRows items={stories} /> : <p className="content-quiet">No stories yet.</p>)}
      </section>
      {stories && children(stories.length)}
    </>
  );
}
