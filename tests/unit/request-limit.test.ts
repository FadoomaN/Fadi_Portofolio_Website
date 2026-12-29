import { expect, test, vi } from 'vitest';

vi.mock('@/lib/supabase/service', () => ({ createServiceSupabaseClient: vi.fn() }));
import { clientAddress, clientNetwork } from '@/lib/server/request-limit';

test.each([
  [{ 'x-real-ip': '192.0.2.1', 'x-forwarded-for': '198.51.100.9' }, '192.0.2.1'],
  [{ 'x-forwarded-for': '198.51.100.9, 192.0.2.1' }, '192.0.2.1'],
  [{}, 'unknown'],
])('the address in %j is %s', (headers, address) => {
  expect(clientAddress(new Request('http://localhost', { headers: headers as Record<string, string> }))).toBe(address);
});

test.each([
  ['192.0.2.1', '192.0.2.1'],
  ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::/64'],
  ['2001:DB8:1:2::9', '2001:db8:1:2::/64'],
  ['2001:db8::1', '2001:db8:0:0::/64'],
  ['::1', '0:0:0:0::/64'],
  ['::ffff:192.0.2.1', '192.0.2.1'],
  ['unknown', 'unknown'],
])('%s counts as %s', (address, network) => {
  expect(clientNetwork(address)).toBe(network);
});
