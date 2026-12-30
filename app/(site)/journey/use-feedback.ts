import { useEffect, useRef, useState } from 'react';
import type { Feedback } from '@/lib/content';

const COMMENTS_PER_PAGE = 20;
const NO_USABLE_ANSWER = 'The website did not answer as it should. Please try again in a moment.';

type Answer = Feedback & { error?: string };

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

/** Reads the reactions and comments of a story, and sends the visitor's own. */
export function useFeedback(entryId: string, initialFeedback: Feedback | null) {
  const [feedback, setFeedback] = useState(initialFeedback);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  function show(answer: Feedback, earlier: Feedback['comments'] = []) {
    // The server sends one comment more than a page holds when there are others after it.
    setHasMore(answer.comments.length > COMMENTS_PER_PAGE);
    setFeedback({ ...answer, comments: [...earlier, ...answer.comments.slice(0, COMMENTS_PER_PAGE)] });
  }

  useEffect(() => {
    const controller = new AbortController();
    read(entryId, {}, controller.signal)
      .then((answer) => show(answer))
      .catch((reason: Error) => {
        if (reason.name !== 'AbortError') setError('Feedback is temporarily unavailable. Reload to try again.');
      });
    return () => controller.abort();
  }, [entryId]);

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
    if (!feedback) return;
    await run(async () => {
      const answer = await send(entryId, { action: 'reaction', value: feedback.vote === value ? 0 : value });
      const { likes, dislikes, vote } = answer;
      setFeedback((current) => current && { ...current, likes, dislikes, vote });
    });
  }

  /** Returns what happened to the comment, or null when it could not be sent. */
  async function publishComment(comment: NewComment): Promise<CommentOutcome | null> {
    let outcome: CommentOutcome = 'published';
    const wasSent = await run(async () => {
      const answer = await send(entryId, { action: 'comment', ...comment });
      if (answer.held) outcome = 'waiting';
      show(answer);
    });
    return wasSent ? outcome : null;
  }

  async function loadMore() {
    const last = feedback?.comments.at(-1);
    if (!last) return;
    await run(async () => {
      const answer = await read(entryId, { before: last.created_at, beforeId: last.id });
      show(answer, feedback?.comments);
    }, 'More comments could not be loaded. Please try again.');
  }

  return { feedback, hasMore, busy, error, react, publishComment, loadMore };
}

async function read(entryId: string, after: Record<string, string>, signal?: AbortSignal) {
  const query = new URLSearchParams({ entry: entryId, ...after });
  return answerOf(await fetch(`/api/feedback?${query}`, { signal }));
}

async function send(entryId: string, message: Record<string, unknown>) {
  const response = await fetch('/api/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ entry: entryId, ...message }),
  });
  return answerOf(response);
}

async function answerOf(response: Response) {
  // The web server in front of the application answers with a page of its own when the application is down.
  const isJson = response.headers.get('Content-Type')?.includes('application/json');
  if (!isJson) throw new Error(NO_USABLE_ANSWER);
  const answer = (await response.json()) as Answer;
  if (!response.ok) throw new Error(answer.error ?? 'Could not save. Please try again.');
  return answer;
}
