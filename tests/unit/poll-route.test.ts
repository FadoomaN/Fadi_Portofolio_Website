import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const { rpc, withinLimit, verifyHuman } = vi.hoisted(() => ({
  rpc: vi.fn(),
  withinLimit: vi.fn(),
  verifyHuman: vi.fn(),
}));
vi.mock('@/lib/server/request-limit', () => ({ withinLimit }));
vi.mock('@/lib/supabase/service', () => ({ createServiceSupabaseClient: () => ({ rpc }) }));
vi.mock('@/lib/server/form-checks', async (original) => ({ ...(await original<object>()), verifyHuman }));

const { POST } = await import('@/app/api/polls/[id]/route');
const id = '11111111-1111-4111-8111-111111111111';
const choice = '22222222-2222-4222-8222-222222222222';
const send = (body: object, poll = id) =>
  POST(
    new NextRequest(`https://example.test/api/polls/${poll}`, {
      method: 'POST',
      headers: { Origin: 'https://example.test', Host: 'example.test' },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: poll }) },
  );
const refuseWith = (code: string) => rpc.mockResolvedValue({ data: null, error: { code, message: code } });

beforeEach(() => {
  for (const name of ['TURNSTILE_SECRET_KEY', 'NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'SUPABASE_SERVICE_ROLE_KEY'])
    vi.stubEnv(name, 'test-only');
  withinLimit.mockResolvedValue(true);
  rpc.mockResolvedValue({ data: { id, hasAnswered: true }, error: null });
});
afterEach(() => vi.clearAllMocks());

test('an accepted answer sets the cookie and returns the poll', async () => {
  const response = await send({ choice, turnstileToken: 'token' });
  expect(await response.json()).toMatchObject({ hasAnswered: true, checksReady: true });
  expect(response.headers.get('Set-Cookie')).toContain('portfolio-visitor=');
  expect(verifyHuman).toHaveBeenCalledWith('token', 'example.test', 'answer');
  expect(rpc.mock.calls.map(([name]) => name)).toEqual(['remember_checked_visitor', 'save_poll_answer']);
});

test.each([
  ['HC001', 403, 'check_needed'],
  ['P0002', 404, undefined],
  ['22023', 409, 'ended'],
  ['23514', 400, undefined],
])('what the database refuses with %s is explained, without a cookie', async (code, status, reason) => {
  refuseWith(code);
  const response = await send({ choice });
  expect(response.status).toBe(status);
  expect((await response.json()).code).toBe(reason);
  expect(response.headers.has('Set-Cookie')).toBe(false);
});

test.each([
  ['a choice that is no ID', { choice: 'tea' }, 400],
  ['an empty text', { body: '  ' }, 400],
  ['a text that is too long', { body: 'word '.repeat(300) }, 400],
  ['a pile of links', { body: 'https://a.example https://b.example https://c.example' }, 422],
  ['a bot that fills in the hidden field', { choice, website: 'x' }, 400],
])('%s is refused before anything is stored', async (_, body, status) => {
  expect((await send(body)).status).toBe(status);
  expect(rpc).not.toHaveBeenCalled();
});

test('too many answers from one address are refused', async () => {
  withinLimit.mockResolvedValue(false);
  expect((await send({ choice })).status).toBe(429);
  expect(rpc).not.toHaveBeenCalled();
});

test('an address that names no poll is not found', async () => {
  expect((await send({ choice }, 'tea')).status).toBe(404);
});
