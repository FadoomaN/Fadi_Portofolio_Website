import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAnswer, RefusedError } from '@/app/fetch-answer';
import type { Feedback, FeedbackPage } from '@/lib/content';

const COMMENTS_PER_PAGE = 20;
const NOT_SAVED = 'Could not save. Please try again.';

/** A comment can wait until the owner has read it. */
export type CommentOutcome = 'published' | 'waiting';

export type NewComment = {
  name: string;
  body: string;
  /** Filled in by programs only. */
  website: FormDataEntryValue | null;
  turnstileToken: string;
  /** The same for every attempt to send one comment, so it is never published twice. */
  requestId: string;
};

type Reaction = 1 | -1 | 0;

/** Reads the reactions and comments on a page, and sends the visitor's own. */
export function useFeedback(page: FeedbackPage, initialFeedback: Feedback | null) {
  const { kind, id } = page;
  const [feedback, setFeedback] = useState(initialFeedback);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** The reaction that waits until the visitor has shown that they are human. */
  const [waiting, setWaiting] = useState<Reaction | null>(null);
  const inFlight = useRef(false);

  function show(answer: Feedback, earlier: Feedback['comments'] = []) {
    // The server sends one comment more than a page holds when there are others after it.
    setHasMore(answer.comments.length > COMMENTS_PER_PAGE);
    setFeedback({ ...answer, comments: [...earlier, ...answer.comments.slice(0, COMMENTS_PER_PAGE)] });
  }

  useEffect(() => {
    const controller = new AbortController();
    read({ kind, id }, {}, controller.signal)
      .then((answer) => show(answer))
      .catch((reason: Error) => {
        if (reason.name !== 'AbortError') setError('Feedback is temporarily unavailable. Reload to try again.');
      });
    return () => controller.abort();
  }, [kind, id]);

  /** Runs one request at a time. Returns whether it succeeded. */
  async function run(request: () => Promise<void>, failure?: string) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await request();
      return true;
    } catch (reason) {
      setError(failure ?? (reason as Error).message);
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  /** Pressing the chosen reaction again takes it back. */
  async function react(value: 1 | -1) {
    if (feedback) await sendReaction(feedback.vote === value ? 0 : value);
  }

  async function sendReaction(value: Reaction, turnstileToken?: string) {
    await run(async () => {
      setWaiting(null);
      try {
        const { likes, dislikes, vote } = await send(page, { action: 'reaction', value, turnstileToken });
        setFeedback((current) => current && { ...current, likes, dislikes, vote });
      } catch (reason) {
        const isCheckNeeded = reason instanceof RefusedError && reason.code === 'check_needed';
        if (!isCheckNeeded || turnstileToken) throw reason;
        setWaiting(value);
      }
    });
  }

  const sendWaiting = useRef<(token: string) => void>(() => {});
  useEffect(() => {
    sendWaiting.current = (token) => {
      if (token && waiting !== null) void sendReaction(waiting, token);
    };
  });
  // The check is drawn again whenever this function changes, so it stays the same one.
  const reactAsHuman = useCallback((token: string) => sendWaiting.current(token), []);

  /** Returns what happened to the comment, or null when it could not be sent. */
  async function publishComment(comment: NewComment): Promise<CommentOutcome | null> {
    let outcome: CommentOutcome = 'published';
    const wasSent = await run(async () => {
      const answer = await send(page, { action: 'comment', ...comment });
      if (answer.held) outcome = 'waiting';
      show(answer);
    });
    return wasSent ? outcome : null;
  }

  async function loadMore() {
    const last = feedback?.comments.at(-1);
    if (!last) return;
    await run(async () => {
      const answer = await read(page, { before: last.created_at, beforeId: last.id });
      show(answer, feedback?.comments);
    }, 'More comments could not be loaded. Please try again.');
  }

  const needsCheck = waiting !== null;
  return { feedback, hasMore, busy, error, needsCheck, react, reactAsHuman, publishComment, loadMore };
}

function read({ kind, id }: FeedbackPage, after: Record<string, string>, signal?: AbortSignal) {
  const query = new URLSearchParams({ on: kind, id, ...after });
  return fetchAnswer<Feedback>(`/api/feedback?${query}`, { signal }, NOT_SAVED);
}

function send({ kind, id }: FeedbackPage, message: Record<string, unknown>) {
  const request = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ on: kind, id, ...message }),
  };
  return fetchAnswer<Feedback>('/api/feedback', request, NOT_SAVED);
}
