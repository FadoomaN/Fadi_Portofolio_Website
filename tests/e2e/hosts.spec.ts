import { request as send } from 'node:http';
import { expect, test } from '@playwright/test';

type Options = { host: string; method?: string; headers?: Record<string, string> };

/** Sends a request the way Nginx does: to this computer, naming the public host and HTTPS. */
function throughNginx(path: string, { host, method = 'GET', headers = {} }: Options) {
  return new Promise<{ status?: number; location?: string }>((resolve, reject) => {
    const outgoing = send(
      {
        host: '127.0.0.1',
        port: 3111,
        path,
        method,
        headers: { Host: host, 'X-Forwarded-Proto': 'https', ...headers },
      },
      (response) => {
        response.resume();
        resolve({ status: response.statusCode, location: response.headers.location });
      },
    );
    outgoing.on('error', reject).end();
  });
}

const ADMIN = 'admin.fadialhazim.com';
const PUBLIC = 'fadialhazim.com';

for (const path of [
  '/',
  '/content/news',
  '/preview/news/x',
  '/home',
  '/website',
  '/logo',
  '/notifications',
  '/newsletter',
  '/profile',
  '/about',
  '/threads',
  '/career',
  '/contact',
  '/messages',
  '/security',
]) {
  test(`${path} on the admin host asks a visitor to sign in`, async () => {
    expect(await throughNginx(path, { host: ADMIN })).toEqual({ status: 307, location: '/login' });
  });
}

test('the public host serves its own pages and sends /admin to the admin host', async () => {
  for (const path of ['/', '/about', '/contact']) {
    expect((await throughNginx(path, { host: PUBLIC })).status, path).toBe(200);
  }
  expect((await throughNginx('/threads', { host: PUBLIC })).status).toBe(404);
  for (const path of ['/admin', '/admin/threads']) {
    expect((await throughNginx(path, { host: PUBLIC })).location, path).toBe(`https://${ADMIN}/`);
  }
  expect((await throughNginx('/admin', { host: ADMIN })).location).toBe('/');
});

test('redirects never name the internal address or another site', async () => {
  expect((await throughNginx('/api/auth/logout', { host: ADMIN, method: 'POST' })).location).toBe('/login');
  expect((await throughNginx('/api/auth/callback?next=//other.test', { host: ADMIN })).location).toBe(
    '/login?recovery=invalid',
  );
});

test('X-Forwarded-Host is ignored', async () => {
  const forged = { 'X-Forwarded-Host': ADMIN };
  expect((await throughNginx('/profile', { host: PUBLIC, headers: forged })).status).toBe(404);
  const write = await throughNginx('/api/admin/profile', {
    host: PUBLIC,
    method: 'PUT',
    headers: { Origin: 'https://other.test', 'X-Forwarded-Host': 'other.test' },
  });
  expect(write.status).toBe(403);
});
