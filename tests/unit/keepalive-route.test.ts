import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { GET } from '@/app/api/internal/supabase-keepalive/route';

const { from, select, limit } = vi.hoisted(() => ({ from: vi.fn(), select: vi.fn(), limit: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from }) }));

const ask = (authorization?: string) =>
  GET(
    new Request('http://localhost/api/internal/supabase-keepalive', {
      headers: authorization ? { authorization } : {},
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('KEEPALIVE_SECRET', 'test-only-secret');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://ref.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'publishable');
  from.mockReturnValue({ select });
  select.mockReturnValue({ limit });
  limit.mockResolvedValue({ data: [{ id: 1 }], error: null });
});
afterEach(() => vi.unstubAllEnvs());

test('is off without a secret', async () => {
  vi.stubEnv('KEEPALIVE_SECRET', '');
  expect((await ask('Bearer test-only-secret')).status).toBe(503);
});

test.each([undefined, 'Bearer wrong', 'Basic test-only-secret', 'Bearer test-only-secret-extra'])(
  'refuses %s without a query',
  async (authorization) => {
    expect((await ask(authorization)).status).toBe(401);
    expect(from).not.toHaveBeenCalled();
  },
);

test('reads one ID and answers without any content', async () => {
  const response = await ask('Bearer test-only-secret');
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(await response.json()).toEqual({ ok: true });
  expect(from.mock.calls).toEqual([['about_content']]);
  expect(select.mock.calls).toEqual([['id']]);
  expect(limit.mock.calls).toEqual([[1]]);
});

test('does not tell why the database failed', async () => {
  limit.mockResolvedValue({ data: null, error: { message: 'internal details' } });
  const response = await ask('Bearer test-only-secret');
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ ok: false });
});
