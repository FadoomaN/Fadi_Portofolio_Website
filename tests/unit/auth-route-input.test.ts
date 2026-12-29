import { NextRequest } from 'next/server';
import { beforeEach, expect, test, vi } from 'vitest';
import { POST as login } from '@/app/api/auth/login/route';
import { POST as recover } from '@/app/api/auth/recover/route';

const { createServerClient } = vi.hoisted(() => ({ createServerClient: vi.fn() }));
vi.mock('@supabase/ssr', () => ({ createServerClient }));

const requestWithNullBody = () =>
  new NextRequest('https://admin.test/api/auth', {
    method: 'POST',
    headers: {
      host: 'admin.fadialhazim.com',
      origin: 'https://admin.fadialhazim.com',
      'content-type': 'application/json',
    },
    body: 'null',
  });

beforeEach(() => {
  vi.clearAllMocks();
  createServerClient.mockReturnValue({});
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.test';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-key';
  process.env.ADMIN_LOGIN_USERNAME = 'admin';
  process.env.ADMIN_AUTH_EMAIL = 'admin@example.test';
});

test('login rejects a JSON null body instead of throwing', async () => {
  const response = await login(requestWithNullBody());
  expect([response.status, await response.json()]).toEqual([400, { error: 'Incorrect username or password.' }]);
});

test('recovery rejects a JSON null body instead of throwing', async () => {
  const response = await recover(requestWithNullBody());
  expect(response.status).toBe(400);
});

test('a request from another site is refused before anything else', async () => {
  const fromElsewhere = () =>
    new NextRequest('https://admin.test/api/auth', {
      method: 'POST',
      headers: { host: 'admin.fadialhazim.com', origin: 'https://other.test' },
      body: '{}',
    });
  expect((await login(fromElsewhere())).status).toBe(403);
  expect((await recover(fromElsewhere())).status).toBe(403);
});
