import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const { rpc, withinLimit, verifyHuman } = vi.hoisted(() => ({
  rpc: vi.fn(),
  withinLimit: vi.fn(),
  verifyHuman: vi.fn(),
}));
vi.mock('@/lib/server/form-checks', async (original) => ({ ...(await original<object>()), verifyHuman }));
vi.mock('@/lib/server/request-limit', () => ({ withinLimit }));
vi.mock('@/lib/supabase/service', () => ({ createServiceSupabaseClient: () => ({ rpc }) }));

const { POST } = await import('@/app/api/feedback/route');
const entry = '11111111-1111-4111-8111-111111111111';
const send = (body: object) =>
  POST(
    new NextRequest('https://example.test/api/feedback', {
      method: 'POST',
      headers: { Origin: 'https://example.test', Host: 'example.test' },
      body: JSON.stringify({ on: 'project', id: entry, ...body }),
    }),
  );

beforeEach(() => {
  for (const name of ['TURNSTILE_SECRET_KEY', 'NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'SUPABASE_SERVICE_ROLE_KEY'])
    vi.stubEnv(name, 'test-only');
  withinLimit.mockResolvedValue(true);
  rpc.mockResolvedValue({ data: { likes: 1 }, error: null });
});
afterEach(() => vi.clearAllMocks());

test('a reaction within the limit is stored', async () => {
  expect((await send({ action: 'reaction', value: 1 })).status).toBe(200);
  expect(withinLimit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'reaction' }));
});

test('a new visitor is asked for the check, and gets no cookie before it', async () => {
  rpc.mockResolvedValue({ data: null, error: { code: 'HC001', message: 'check' } });
  const response = await send({ action: 'reaction', value: 1 });
  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ code: 'check_needed' });
  expect(response.headers.has('Set-Cookie')).toBe(false);
  expect(verifyHuman).not.toHaveBeenCalled();
});

test('a visitor who passes the check is remembered before the reaction is stored', async () => {
  const response = await send({ action: 'reaction', value: -1, turnstileToken: 'token' });
  expect(verifyHuman).toHaveBeenCalledWith('token', 'example.test', 'reaction');
  expect(rpc.mock.calls.map(([name]) => name)).toEqual(['remember_checked_visitor', 'save_reaction']);
  expect(response.headers.get('Set-Cookie')).toContain('portfolio-visitor=');
});

test('one address cannot become a new visitor again and again', async () => {
  withinLimit.mockImplementation(async (_, { action }) => action !== 'new_visitor');
  expect((await send({ action: 'reaction', value: 1, turnstileToken: 'token' })).status).toBe(429);
  expect(rpc).not.toHaveBeenCalled();
});

test('reactions are closed while the check cannot run', async () => {
  vi.stubEnv('TURNSTILE_SECRET_KEY', '');
  expect((await send({ action: 'reaction', value: 1 })).status).toBe(503);
  expect(rpc).not.toHaveBeenCalled();
});

test('feedback on an unknown kind of page is refused', async () => {
  expect((await send({ on: 'news', action: 'reaction', value: 1 })).status).toBe(400);
});

test.each([
  ['reaction', { value: 1 }],
  ['comment', { name: 'Reader', body: 'Hello', requestId: entry }],
])('a %s over the limit of an address is refused', async (action, fields) => {
  withinLimit.mockResolvedValue(false);
  expect((await send({ action, ...fields })).status).toBe(429);
  expect(withinLimit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action }));
  expect(rpc).not.toHaveBeenCalled();
});

test.each([
  ['reaction', { value: 1 }, 'Your reaction was not saved. Please try again.'],
  ['comment', { name: 'Reader', body: 'Hello', requestId: entry }, 'Your comment was not published. Please try again.'],
])('a visitor learns what happened to a %s when a service cannot be reached', async (action, fields, error) => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  withinLimit.mockRejectedValue(new Error('no connection'));
  const response = await send({ action, ...fields });
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error });
});
