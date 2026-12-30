import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { runRegularly } from '@/lib/server/run-regularly';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

test('waits for a run that takes longer than the time between two', async () => {
  let finish = () => {};
  const task = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  runRegularly('A task', 1000, task);
  await vi.advanceTimersByTimeAsync(3500);
  expect(task).toHaveBeenCalledOnce();
  finish();
  await vi.advanceTimersByTimeAsync(1000);
  expect(task).toHaveBeenCalledTimes(2);
});
