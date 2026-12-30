'use client';

import TurnstileCheck from '@/app/components/turnstile-check';
import type { Feedback, FeedbackPage } from '@/lib/content';
import Comments from './comments';
import Reactions from './reactions';
import { useFeedback } from './use-feedback';
import styles from './feedback.module.css';

type Props = { page: FeedbackPage; initialFeedback?: Feedback | null };

/** Reactions and comments under a project, a Journey thread or a story. */
export default function PageFeedback({ page, initialFeedback = null }: Props) {
  const { feedback, hasMore, busy, error, needsCheck, react, reactAsHuman, publishComment, loadMore } = useFeedback(
    page,
    initialFeedback,
  );
  return (
    <div className={styles.feedback}>
      <Reactions feedback={feedback} busy={busy} onReact={react} />
      {needsCheck && feedback?.turnstileSiteKey && (
        <div className={styles.check}>
          <p className={styles.note}>One quick check that you are human, then your reaction counts.</p>
          <TurnstileCheck siteKey={feedback.turnstileSiteKey} action="reaction" onToken={reactAsHuman} revision={0} />
        </div>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Comments
        pageId={page.id}
        feedback={feedback}
        busy={busy}
        hasMore={hasMore}
        onPublish={publishComment}
        onLoadMore={loadMore}
      />
    </div>
  );
}
