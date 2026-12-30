import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const database = vi.hoisted(() => ({ rpc: vi.fn(), insert: vi.fn(), notifications: vi.fn() }));
const withinLimit = vi.hoisted(() => vi.fn());
vi.mock('@/lib/server/request-limit', () => ({ withinLimit }));
vi.mock('@/lib/supabase/service', () => ({
  createServiceSupabaseClient: () => ({
    rpc: database.rpc,
    from: (table: string) =>
      table === 'owner_notifications'
        ? { select: () => ({ eq: () => ({ single: database.notifications }) }) }
        : { insert: () => ({ select: () => ({ single: database.insert }) }) },
  }),
}));
vi.mock('@/lib/server/form-checks', async (original) => ({
  ...(await original<typeof import('@/lib/server/form-checks')>()),
  verifyHuman: vi.fn(),
}));

const { POST } = await import('@/app/api/contact/route');
const COOKIE = 'portfolio-contact-visitor';
const send = (cookie?: string) =>
  POST(
    new NextRequest('https://example.test/api/contact', {
      method: 'POST',
      headers: {
        Origin: 'https://example.test',
        Host: 'example.test',
        ...(cookie && { Cookie: `${COOKIE}=${cookie}` }),
      },
      body: JSON.stringify({
        name: 'Reader',
        email: 'reader@example.test',
        subject: 'Hello',
        message: 'A message that is long enough.',
      }),
    }),
  );

beforeEach(() => {
  for (const name of [
    'TURNSTILE_SECRET_KEY',
    'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'RESEND_API_KEY',
  ]) {
    vi.stubEnv(name, 'placeholder');
  }
  vi.stubEnv('CONTACT_RECIPIENT_EMAIL', 'owner@example.test');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status: 500 })),
  );
  withinLimit.mockResolvedValue(true);
  database.rpc.mockResolvedValue({ error: null });
  database.notifications.mockResolvedValue({ data: { email: null }, error: null });
  database.insert.mockResolvedValue({ data: { id: 'message' }, error: null });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test('a retry after a failure counts for the same visitor', async () => {
  const first = await send();
  const visitor = first.cookies.get(COOKIE)?.value;
  expect(first.status).toBe(502);
  expect(visitor).toBeTruthy();

  database.insert.mockResolvedValue({ data: null, error: { message: 'down' } });
  const second = await send(visitor);
  expect([second.status, second.cookies.get(COOKIE)?.value]).toEqual([503, visitor]);
  expect(database.rpc.mock.calls.map(([, values]) => values)).toEqual([{ p_visitor: visitor }, { p_visitor: visitor }]);
});

test('an attempt that was not counted sets no cookie', async () => {
  database.rpc.mockResolvedValue({ error: { code: 'P0001' } });
  const response = await send();
  expect([response.status, response.cookies.get(COOKIE)]).toEqual([429, undefined]);
});

test('an address over its limit is refused before anything is stored', async () => {
  withinLimit.mockResolvedValue(false);
  expect((await send()).status).toBe(429);
  withinLimit.mockRejectedValue(new Error('down'));
  expect((await send()).status).toBe(503);
  expect(database.rpc).not.toHaveBeenCalled();
  expect(database.insert).not.toHaveBeenCalled();
});

test('the form is closed without an address to send to', async () => {
  vi.stubEnv('CONTACT_RECIPIENT_EMAIL', '');
  const response = await send();
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: 'The contact service is not configured yet.' });
  expect(database.insert).not.toHaveBeenCalled();
});

const mailedTo = () => JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body)).to;

test('a message goes to the address that the owner chose in the admin', async () => {
  vi.stubEnv('CONTACT_RECIPIENT_EMAIL', '');
  vi.mocked(fetch).mockResolvedValue(new Response('{}'));
  database.notifications.mockResolvedValue({ data: { email: 'chosen@example.test' }, error: null });
  expect((await send()).status).toBe(200);
  expect(mailedTo()).toEqual(['chosen@example.test']);
});

test('a message still reaches the owner when the chosen address cannot be read', async () => {
  vi.mocked(fetch).mockResolvedValue(new Response('{}'));
  database.notifications.mockResolvedValue({ data: null, error: { message: 'down' } });
  expect((await send()).status).toBe(200);
  expect(mailedTo()).toEqual(['owner@example.test']);
});
