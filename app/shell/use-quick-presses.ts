import { useRef } from 'react';

/** Counts presses that follow each other quickly. Returns what to call for each, which says when there are enough. */
export function useQuickPresses(needed: number, withinMs: number) {
  const presses = useRef<number[]>([]);

  return () => {
    const now = performance.now();
    presses.current = [...presses.current.filter((time) => now - time < withinMs), now];
    if (presses.current.length < needed) return false;
    presses.current = [];
    return true;
  };
}
