import { useCallback, useRef, useState } from 'react';
import { fetchAnswer, RefusedError } from '@/app/fetch-answer';
import { POLL_ANSWERS_PER_PAGE, type Poll } from '@/lib/polls';

/** What the visitor filled in: a choice, or a text with a name. */
export type FilledIn = Record<string, FormDataEntryValue>;

const NOT_SAVED = 'Your answer was not saved. Please try again.';
const NOT_LOADED = 'More answers could not be loaded. Please try again.';

/** Sends the visitor's answer to a poll, and reads more of what others wrote. */
export function usePoll(initialPoll: Poll) {
  const { id } = initialPoll;
  const [poll, setPoll] = useState(() => withOnePage(initialPoll));
  const [hasMore, setHasMore] = useState(() => goesOn(initialPoll));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [hasJustAnswered, setHasJustAnswered] = useState(false);
  /** The answer that waits until the visitor has shown that they are human. */
  const [waiting, setWaiting] = useState<FilledIn | null>(null);
  const inFlight = useRef(false);

  /** Runs one request at a time. */
  const run = useCallback(async (request: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await request();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, []);

  const send = useCallback(
    (filledIn: FilledIn, turnstileToken?: string) =>
      run(async () => {
        setWaiting(null);
        try {
          const answered = await sendAnswer(id, { ...filledIn, turnstileToken });
          setPoll(withOnePage(answered));
          setHasMore(goesOn(answered));
          setHasJustAnswered(true);
        } catch (reason) {
          const code = reason instanceof RefusedError ? reason.code : undefined;
          if (code === 'ended') setPoll(withOnePage(await readPoll(id)));
          if (code !== 'check_needed' || turnstileToken) throw reason;
          setWaiting(filledIn);
        }
      }),
    [id, run],
  );

  const sendAsHuman = useCallback(
    (token: string) => {
      if (token && waiting) void send(waiting, token);
    },
    [send, waiting],
  );

  function loadMore() {
    const last = poll.answers.at(-1);
    if (!last) return;
    void run(async () => {
      const next = await readPoll(id, { before: last.createdAt, beforeId: last.id });
      setPoll((current) => ({ ...current, answers: [...current.answers, ...withOnePage(next).answers] }));
      setHasMore(goesOn(next));
    });
  }

  return { poll, hasMore, busy, error, hasJustAnswered, needsCheck: waiting !== null, send, sendAsHuman, loadMore };
}

/** The server sends one answer more than a page holds when there are others after it. */
const goesOn = (poll: Poll) => poll.answers.length > POLL_ANSWERS_PER_PAGE;
const withOnePage = (poll: Poll): Poll => ({ ...poll, answers: poll.answers.slice(0, POLL_ANSWERS_PER_PAGE) });

function readPoll(id: string, after: Record<string, string> = {}) {
  return fetchAnswer<Poll>(`/api/polls/${id}?${new URLSearchParams(after)}`, {}, NOT_LOADED);
}

function sendAnswer(id: string, answer: Record<string, unknown>) {
  const request = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(answer),
  };
  return fetchAnswer<Poll>(`/api/polls/${id}`, request, NOT_SAVED);
}
