import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const { rpc, sendMail, withinLimit, verifyHuman, remove } = vi.hoisted(() => ({
  rpc: vi.fn(),
  sendMail: vi.fn(),
  withinLimit: vi.fn(),
  verifyHuman: vi.fn(),
  remove: vi.fn(),
}));
vi.mock('next/server', async (original) => ({
  ...(await original<typeof import('next/server')>()),
  after: (work: () => unknown) => void work(),
}));
vi.mock('@/lib/supabase/service', () => ({
  createServiceSupabaseClient: () => ({ rpc, from: () => ({ delete: () => ({ eq: remove }) }) }),
}));
vi.mock('@/lib/server/send-mail', () => ({ canSendMail: () => true, sendMail }));
vi.mock('@/lib/server/request-limit', () => ({ withinLimit }));
vi.mock('@/lib/server/form-checks', () => ({ verifyHuman }));

const { POST: subscribe } = await import('@/app/api/newsletter/route');
const { POST: leave } = await import('@/app/api/newsletter/leave/route');
const TOKEN = '10000000-0000-4000-8000-0000000000aa';

const send = (body: object, origin = 'https://example.test') =>
  subscribe(
    new NextRequest('https://example.test/api/newsletter', {
      method: 'POST',
      headers: { Origin: origin, Host: 'example.test' },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  for (const name of ['TURNSTILE_SECRET_KEY', 'NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) {
    vi.stubEnv(name, 'placeholder');
  }
  withinLimit.mockResolvedValue(true);
  sendMail.mockResolvedValue(undefined);
  rpc.mockResolvedValue({ data: TOKEN, error: null });
  remove.mockResolvedValue({ data: null, error: null });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

test('asks a new subscriber to confirm by mail', async () => {
  const answer = await send({ email: ' Reader@Example.test ' });
  expect([answer.status, await answer.json()]).toEqual([200, { ok: true }]);
  expect(rpc).toHaveBeenCalledWith('request_subscription', { p_email: 'reader@example.test', p_daily_limit: 15 });
  expect(sendMail.mock.calls[0][0].to).toBe('reader@example.test');
  expect(sendMail.mock.calls[0][0].text).toContain(`/newsletter/confirm?token=${TOKEN}`);
});

test('answers the same when the address subscribes already', async () => {
  rpc.mockResolvedValue({ data: null, error: null });
  const answer = await send({ email: 'reader@example.test' });
  expect([answer.status, await answer.json()]).toEqual([200, { ok: true }]);
  expect(sendMail).not.toHaveBeenCalled();
});

test('refuses other sites, bots and too many attempts before it writes anything', async () => {
  const email = 'reader@example.test';
  expect((await send({ email }, 'https://other.test')).status).toBe(403);
  expect((await send({ email, website: 'x' })).status).toBe(400);
  expect((await send({ email: 'reader' })).status).toBe(400);
  withinLimit.mockResolvedValue(false);
  expect((await send({ email })).status).toBe(429);
  expect(rpc).not.toHaveBeenCalled();
});

test('a mail program can end the subscription with the link alone', async () => {
  const request = (token: string) =>
    new NextRequest(`https://example.test/api/newsletter/leave?token=${token}`, {
      method: 'POST',
      body: 'List-Unsubscribe=One-Click',
    });
  expect((await leave(request(TOKEN))).status).toBe(200);
  expect(remove).toHaveBeenCalledWith('token', TOKEN);
  expect((await leave(request('x'))).status).toBe(404);
});
