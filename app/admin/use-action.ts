'use client';

import { useRef, useState } from 'react';
import { AdminRequestError, errorMessage } from './admin-request';

/** `field` names the field that the server refused. */
const IDLE = { busy: false, error: '', notice: '', field: '' };

export type Action = ReturnType<typeof useAction>;

/** Runs one save, upload or delete at a time and keeps what to tell the owner about it. */
export function useAction() {
  const [state, setState] = useState(IDLE);
  const running = useRef(false);

  /** The task returns the message to show when it succeeds. The result says whether it did. */
  const run = async (task: () => Promise<string | void>) => {
    if (running.current) return false;
    running.current = true;
    setState({ ...IDLE, busy: true });
    try {
      const notice = await task();
      setState({ ...IDLE, notice: notice ?? '' });
      return true;
    } catch (reason) {
      const field = reason instanceof AdminRequestError ? (reason.field ?? '') : '';
      setState({ ...IDLE, error: errorMessage(reason), field });
      return false;
    } finally {
      running.current = false;
    }
  };

  return {
    ...state,
    run,
    /** What the server said about one field, to show beside it. */
    problemOf: (field: string) => (field && field === state.field ? state.error : ''),
    fail: (error: string) => setState({ ...IDLE, error }),
    /** Removes the last message, for example when the owner continues to edit. */
    clear: () => {
      if (!running.current) setState(IDLE);
    },
  };
}
