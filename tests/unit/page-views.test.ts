import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { POST } from '@/app/api/views/route';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/service', () => ({ createServiceSupabaseClient: () => ({ rpc }) }));

const BROWSER = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';
const HOST = 'fadialhazim.com';
type Visit = { host?: string; origin?: string; agent?: string; path?: unknown };
let isWithinLimit = true;

const open = ({ host = HOST, origin = `https://${host}`, agent = BROWSER, path = '/about' }: Visit) =>
  POST(
    new NextRequest(`https://${host}/api/views`, {
      method: 'POST',
      headers: { host, origin, 'user-agent': agent },
      body: JSON.stringify({ path }),
    }),
  );
const counted = () => rpc.mock.calls.filter(([name]) => name === 'count_page_view');

beforeEach(() => {
  isWithinLimit = true;
  rpc.mockReset();
  rpc.mockImplementation(async (name) => ({ data: name === 'reserve_request' ? isWithinLimit : null, error: null }));
});

describe('a view', () => {
  test('is counted with the address of the page and nothing else', async () => {
    expect((await open({})).status).toBe(204);
    expect(counted()).toEqual([['count_page_view', { p_path: '/about' }]]);
  });

  test.each([
    ['a search engine', { agent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' }],
    ['the admin', { host: 'admin.fadialhazim.com' }],
    ['an address that is not text', { path: ['/about'] }],
    ['an address that is too long', { path: `/${'a'.repeat(401)}` }],
    ['an address with a null character', { path: '/about\u0000' }],
    ['an address without a slash', { path: 'about' }],
  ])('is left out for %s', async (_, request) => {
    expect((await open(request)).status).toBe(204);
    expect(counted()).toEqual([]);
  });

  test('is left out when one address opens far more than a person reads', async () => {
    isWithinLimit = false;
    expect((await open({})).status).toBe(204);
    expect(counted()).toEqual([]);
  });

  test('is refused from another website', async () => {
    expect((await open({ origin: 'https://example.test' })).status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });
});
