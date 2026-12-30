'use client';

import { useEffect, useId, useRef } from 'react';
import type { Poll } from '@/lib/polls';
import PollAnswers from './poll-answers';
import PollForm from './poll-form';
import PollResult from './poll-result';
import { usePoll } from './use-poll';
import styles from './poll-card.module.css';

const TIME = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Stockholm',
});

/** A question to the visitors. Each visitor answers once, and then sees what the others think. */
export default function PollCard({ poll: initialPoll }: { poll: Poll }) {
  const { poll, hasMore, busy, error, hasJustAnswered, needsCheck, send, sendAsHuman, loadMore } = usePoll(initialPoll);
  const headingId = useId();
  const thanks = useRef<HTMLParagraphElement>(null);
  const canAnswer = poll.isOpen && !poll.hasAnswered && poll.checksReady;
  const showsResult = poll.kind === 'choice' && poll.choices.every(({ votes }) => votes !== null);

  // The form that held the focus is gone once it has been sent.
  useEffect(() => {
    if (hasJustAnswered) thanks.current?.focus();
  }, [hasJustAnswered]);

  return (
    <section className={styles.poll} aria-labelledby={headingId}>
      <div className={styles.columns}>
        <div>
          <p className={styles.label}>{poll.kind === 'choice' ? 'Poll' : 'Question to you'}</p>
          <h2 id={headingId}>{poll.question}</h2>
          {poll.note && <p className={styles.note}>{poll.note}</p>}
          <p className={styles.facts}>{factsOf(poll)}</p>
        </div>
        <div className={styles.answer}>
          {canAnswer && (
            <PollForm
              poll={poll}
              labelledBy={headingId}
              busy={busy}
              needsCheck={needsCheck}
              onSend={send}
              onToken={sendAsHuman}
            />
          )}
          {showsResult && <PollResult poll={poll} />}
          {poll.isOpen && !poll.hasAnswered && !poll.checksReady && (
            <p className={styles.note}>Answers are temporarily unavailable. Please try again later.</p>
          )}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          {poll.hasAnswered && (
            <p className={styles.thanks} ref={thanks} tabIndex={-1}>
              {poll.kind === 'choice'
                ? 'Thank you for your vote.'
                : 'Thank you! New answers are shown here once they have been read.'}
            </p>
          )}
        </div>
      </div>
      {poll.answers.length > 0 && (
        <PollAnswers answers={poll.answers} hasMore={hasMore} busy={busy} onLoadMore={loadMore} />
      )}
    </section>
  );
}

/** "12 votes · Open until 5 Jan 2027, 18:00" */
function factsOf({ kind, total, endsAt, isOpen }: Poll) {
  const noun = kind === 'choice' ? 'vote' : 'answer';
  const count = total === 1 ? `1 ${noun}` : `${total} ${noun}s`;
  const end = endsAt && `${isOpen ? 'Open until' : 'Ended'} ${TIME.format(new Date(endsAt))}`;
  return [count, end].filter(Boolean).join(' · ');
}
