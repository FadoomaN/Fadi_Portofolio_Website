import type { PollAnswer } from '@/lib/polls';
import { formatDate } from '@/lib/format-date';
import styles from './poll-answers.module.css';

type Props = { answers: PollAnswer[]; hasMore: boolean; busy: boolean; onLoadMore: () => void };

/** What visitors wrote, once the owner has let it through. */
export default function PollAnswers({ answers, hasMore, busy, onLoadMore }: Props) {
  return (
    <div className={styles.answers}>
      <ul aria-label="Answers">
        {answers.map(({ id, author, body, createdAt }) => (
          <li key={id}>
            <p>{body}</p>
            <p className={styles.author}>
              {author || 'Anonymous'} <time dateTime={createdAt}>{formatDate(createdAt)}</time>
            </p>
          </li>
        ))}
      </ul>
      {hasMore && (
        <button className="button button-outline" type="button" onClick={onLoadMore} disabled={busy}>
          Show more answers
        </button>
      )}
    </div>
  );
}
