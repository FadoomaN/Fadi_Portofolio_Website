import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const { rpc, withinLimit } = vi.hoisted(() => ({ rpc: vi.fn(), withinLimit: vi.fn() }));
vi.mock('@/lib/server/request-limit', () => ({ withinLimit }));
vi.mock('@/lib/supabase/service', () => ({ createServiceSupabaseClient: () => ({ rpc }) }));

const { POST } = await import('@/app/api/feedback/route');
const entry = '11111111-1111-4111-8111-111111111111';
const send = (body: object) =>
  POST(
    new NextRequest('https://example.test/api/feedback', {
      method: 'POST',
      headers: { Origin: 'https://example.test', Host: 'example.test' },
      body: JSON.stringify({ entry, ...body }),
    }),
  );

beforeEach(() => {
  withinLimit.mockResolvedValue(true);
  rpc.mockResolvedValue({ data: { likes: 1 }, error: null });
});
afterEach(() => vi.clearAllMocks());

test('a reaction within the limit is stored', async () => {
  expect((await send({ action: 'reaction', value: 1 })).status).toBe(200);
  expect(withinLimit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'reaction' }));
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
