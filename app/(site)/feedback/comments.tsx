import type { Feedback, PublicComment } from '@/lib/content';
import { formatDate } from '@/lib/format-date';
import CommentForm from './comment-form';
import type { CommentOutcome, NewComment } from './use-feedback';
import styles from './feedback.module.css';

type Props = {
  pageId: string;
  feedback: Feedback | null;
  busy: boolean;
  hasMore: boolean;
  onPublish: (comment: NewComment) => Promise<CommentOutcome | null>;
  onLoadMore: () => void;
};

export default function Comments({ pageId, feedback, busy, hasMore, onPublish, onLoadMore }: Props) {
  const headingId = `comments-${pageId}`;
  return (
    <section className={styles.conversation} aria-labelledby={headingId}>
      <div>
        <h2 id={headingId}>
          Comments <small>{feedback?.commentCount ?? ''}</small>
        </h2>
        {feedback && <CommentAccess feedback={feedback} busy={busy} onPublish={onPublish} />}
      </div>
      <div>
        {feedback?.commentsEnabled && !feedback.comments.length && <p className={styles.note}>No comments yet.</p>}
        <ul className={styles.comments}>
          {feedback?.comments.map((comment) => (
            <Comment comment={comment} key={comment.id} />
          ))}
        </ul>
        {hasMore && (
          <button className="button button-outline" type="button" onClick={onLoadMore} disabled={busy}>
            Show more comments
          </button>
        )}
      </div>
    </section>
  );
}

type AccessProps = Pick<Props, 'busy' | 'onPublish'> & { feedback: Feedback };

/** The form, or why there is none. */
function CommentAccess({ feedback, busy, onPublish }: AccessProps) {
  if (!feedback.commentsEnabled) return <p className={styles.note}>Comments are closed on this page.</p>;
  if (!feedback.checksReady) {
    return <p className={styles.note}>Comments are temporarily unavailable. Please try again later.</p>;
  }
  return <CommentForm turnstileSiteKey={feedback.turnstileSiteKey} busy={busy} onPublish={onPublish} />;
}

function Comment({ comment }: { comment: PublicComment }) {
  return (
    <li>
      <p className={styles.author}>
        <strong>{comment.author_name}</strong>
        <time dateTime={comment.created_at}>{formatDate(comment.created_at)}</time>
      </p>
      <p>{comment.body}</p>
    </li>
  );
}
