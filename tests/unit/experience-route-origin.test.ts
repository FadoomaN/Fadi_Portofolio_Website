import { NextRequest } from 'next/server';
import { beforeEach, expect, test, vi } from 'vitest';
import { DELETE as deleteExperience, POST as saveExperience } from '@/app/api/admin/experiences/route';

const { createServerSupabaseClient } = vi.hoisted(() => ({ createServerSupabaseClient: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const request = (method: 'POST' | 'DELETE') => new NextRequest('https://admin.test/api/admin/experiences', {
  method,
  headers: { origin: 'https://attacker.test', 'content-type': 'application/json' },
  body: JSON.stringify({ id: '11111111-1111-4111-8111-111111111111' }),
});

beforeEach(() => {
  vi.clearAllMocks();
});

test.each([
  ['POST', saveExperience],
  ['DELETE', deleteExperience],
] as const)('%s rejects cross-origin requests before accessing the admin session', async (method, handler) => {
  const response = await handler(request(method));

  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({ error: 'Invalid request origin.' });
  expect(createServerSupabaseClient).not.toHaveBeenCalled();
});
