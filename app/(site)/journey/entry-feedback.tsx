'use client';

import type { Feedback } from '@/lib/content';
import Comments from './comments';
import Reactions from './reactions';
import { useFeedback } from './use-feedback';
import styles from './feedback.module.css';

type Props = { entryId: string; initialFeedback?: Feedback | null };

/** Reactions and comments under a journey story. */
export default function EntryFeedback({ entryId, initialFeedback = null }: Props) {
  const { feedback, hasMore, busy, error, react, publishComment, loadMore } = useFeedback(entryId, initialFeedback);
  return (
    <div className={styles.feedback}>
      <Reactions feedback={feedback} busy={busy} onReact={react} />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Comments
        entryId={entryId}
        feedback={feedback}
        busy={busy}
        hasMore={hasMore}
        onPublish={publishComment}
        onLoadMore={loadMore}
      />
    </div>
  );
}
