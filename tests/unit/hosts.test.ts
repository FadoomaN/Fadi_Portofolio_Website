import { describe, expect, test } from 'vitest';
import { sameOrigin } from '@/lib/admin-auth';
import { localPath, requestHostname } from '@/lib/hosts';

// Behind Nginx, Next.js reports its own address in request.url.
const request = (headers: Record<string, string>) => new Request('http://localhost:3000/api/x', { headers });

test('the host name comes from the Host header', () => {
  expect(requestHostname(request({ host: 'Admin.Fadialhazim.com:443' }))).toBe('admin.fadialhazim.com');
});

test.each([
  ['/reset-password', '/reset-password'],
  ['/threads?tab=1', '/threads?tab=1'],
  [null, '/'],
  ['https://other.test', '/'],
  ['//other.test', '/'],
  ['/\\other.test', '/'],
  ['/\t/other.test', '/'],
  ['/.//other.test', '/other.test'],
])('localPath(%j) stays on this site', (value, expected) => {
  expect(localPath(value)).toBe(expected);
});

describe('sameOrigin', () => {
  test.each([
    ['https://admin.fadialhazim.com', 'localhost:3000', true],
    ['http://admin.localhost:3000', 'admin.localhost:3000', true],
    ['http://localhost:3000', 'admin.fadialhazim.com', false],
    ['http://admin.fadialhazim.com', 'localhost:3000', false],
    ['https://other.test', 'fadialhazim.com', false],
    ['null', 'fadialhazim.com', false],
  ])('origin %s with host %s: %s', (origin, host, allowed) => {
    expect(sameOrigin(request({ origin, host }))).toBe(allowed);
  });

  test('a request without an origin is refused', () => {
    expect(sameOrigin(request({ host: 'fadialhazim.com' }))).toBe(false);
  });
});
