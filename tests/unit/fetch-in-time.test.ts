import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fetchInTime } from '@/lib/supabase/fetch-in-time';

/** A server that takes the request and never answers. */
const neverAnswers = (_: unknown, options?: RequestInit) =>
  new Promise<Response>((_, reject) => {
    options?.signal?.addEventListener('abort', () => reject(options.signal?.reason));
  });

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('a request without an answer ends as an AbortError after eight seconds', async () => {
  vi.stubGlobal('fetch', neverAnswers);
  const ended = expect(fetchInTime('https://supabase.test')).rejects.toMatchObject({ name: 'AbortError' });
  await vi.advanceTimersByTimeAsync(8_000);
  await ended;
});

test('an image may take longer to send', async () => {
  vi.stubGlobal('fetch', neverAnswers);
  let hasEnded = false;
  const sending = fetchInTime('https://supabase.test/storage/v1/object/media/a.png').catch(() => (hasEnded = true));
  await vi.advanceTimersByTimeAsync(59_000);
  expect(hasEnded).toBe(false);
  await vi.advanceTimersByTimeAsync(1_000);
  await sending;
  expect(hasEnded).toBe(true);
});

test('the caller can still stop its request', async () => {
  vi.stubGlobal('fetch', neverAnswers);
  const caller = new AbortController();
  const ended = expect(fetchInTime('https://supabase.test', { signal: caller.signal })).rejects.toThrow('changed page');
  caller.abort(new Error('changed page'));
  await ended;
});

test('an answer is passed on, and nothing waits after it', async () => {
  const answer = new Response('ok');
  vi.stubGlobal('fetch', async () => answer);
  expect(await fetchInTime('https://supabase.test')).toBe(answer);
  expect(vi.getTimerCount()).toBe(0);
});
