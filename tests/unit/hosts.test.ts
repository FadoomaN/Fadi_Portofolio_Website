import { describe, expect, test } from 'vitest';
import { sameOrigin } from '@/lib/admin-auth';
import { requestHostname, signInOrigin } from '@/lib/hosts';

// Behind Nginx, Next.js reports its own address in request.url.
const request = (headers: Record<string, string>) => new Request('http://localhost:3000/api/x', { headers });

test('the host name comes from the Host header', () => {
  expect(requestHostname(request({ host: 'Admin.Fadialhazim.com:443' }))).toBe('admin.fadialhazim.com');
});

test.each([
  [{ host: 'admin.fadialhazim.com', 'x-forwarded-proto': 'https' }, 'https://admin.fadialhazim.com'],
  [{ host: 'other.test' }, 'https://admin.fadialhazim.com'],
  [{ host: 'admin.fadialhazim.com.other.test:3000' }, 'https://admin.fadialhazim.com'],
  [{ host: 'fadialhazim.com' }, 'https://admin.fadialhazim.com'],
  [{ host: 'localhost:3000' }, 'http://localhost:3000'],
])('sign-in mail sent for %j leads to %s', (headers, origin) => {
  expect(signInOrigin(request(headers as Record<string, string>))).toBe(origin);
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
