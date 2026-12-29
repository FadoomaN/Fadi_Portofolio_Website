'use client';

import { useEffect, useState } from 'react';
import { adminRequest, errorMessage } from './admin-request';

type State<Result> = { result: Result | null; error: string };

/** Reads a value from an admin route when a page opens. */
export function useLoaded<Result>(path: string) {
  const [state, setState] = useState<State<Result>>({ result: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    adminRequest<Result>(path, 'The page could not be loaded.', { method: 'GET', signal: request.signal }).then(
      (result) => setState({ result, error: '' }),
      (reason) => {
        if (!request.signal.aborted) setState({ result: null, error: errorMessage(reason) });
      },
    );
    return () => request.abort();
  }, [path, attempt]);
  return {
    ...state,
    retry: () => {
      setState({ result: null, error: '' });
      setAttempt((count) => count + 1);
    },
  };
}

/** What stands in for a value that is on its way, or that could not be read. */
export function Loading({ error, retry }: { error: string; retry: () => void }) {
  if (!error)
    return (
      <p className="content-quiet" role="status">
        Loading…
      </p>
    );
  return (
    <div className="content-message is-problem" role="alert">
      <p>{error}</p>
      <button type="button" className="admin-button" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
