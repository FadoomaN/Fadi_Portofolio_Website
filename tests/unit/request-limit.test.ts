import { expect, test, vi } from 'vitest';

vi.mock('@/lib/supabase/service', () => ({ createServiceSupabaseClient: vi.fn() }));
import { clientAddress } from '@/lib/server/request-limit';

test.each([
  [{ 'x-real-ip': '192.0.2.1', 'x-forwarded-for': '198.51.100.9' }, '192.0.2.1'],
  [{ 'x-forwarded-for': '198.51.100.9, 192.0.2.1' }, '192.0.2.1'],
  [{}, 'unknown'],
])('the address in %j is %s', (headers, address) => {
  expect(clientAddress(new Request('http://localhost', { headers: headers as Record<string, string> }))).toBe(address);
});
