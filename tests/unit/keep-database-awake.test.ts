import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { keepDatabaseAwake } from '@/lib/server/keep-database-awake';

const HOUR = 60 * 60_000;
const { createClient, from, limit } = vi.hoisted(() => ({ createClient: vi.fn(), from: vi.fn(), limit: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://ref.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'publishable');
  limit.mockResolvedValue({ error: null });
  from.mockReturnValue({ select: () => ({ limit }) });
  createClient.mockReturnValue({ from });
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

test('reads from a table at the start and twelve times a day, as a visitor', async () => {
  keepDatabaseAwake();
  expect(from.mock.calls).toEqual([['about_content']]);
  await vi.advanceTimersByTimeAsync(24 * HOUR);
  expect(from).toHaveBeenCalledTimes(13);
  expect(createClient.mock.calls[0].slice(0, 2)).toEqual(['https://ref.supabase.co', 'publishable']);
});

test('goes on after the database did not answer', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  limit.mockResolvedValueOnce({ error: { message: 'paused' } });
  keepDatabaseAwake();
  await vi.advanceTimersByTimeAsync(2 * HOUR);
  expect(log).toHaveBeenCalledTimes(1);
  expect(from).toHaveBeenCalledTimes(2);
});
