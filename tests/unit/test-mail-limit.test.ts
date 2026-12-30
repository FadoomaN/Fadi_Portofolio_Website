import { expect, test, vi } from 'vitest';

const withinLimit = vi.hoisted(() => vi.fn());
const authorizeAdmin = vi.hoisted(() => vi.fn(async () => ({ supabase: {}, user: { id: 'owner' } })));
const { sendTestMail, testLetter } = vi.hoisted(() => ({
  sendTestMail: vi.fn(async () => ({ ok: true })),
  testLetter: vi.fn(async () => ({ ok: true })),
}));
vi.mock('@/lib/server/request-limit', () => ({ withinLimit }));
vi.mock('@/lib/admin-auth', () => ({ authorizeAdmin, sameOrigin: () => true }));
vi.mock('@/lib/server/owner-notifications', () => ({ sendTestMail }));
vi.mock('@/lib/server/newsletters', () => ({ testLetter }));

const { NextRequest } = await import('next/server');
const notifications = await import('@/app/api/admin/notifications/test/route');
const letters = await import('@/app/api/admin/newsletter/letters/[id]/test/route');

const testBoth = async () => {
  const request = () => new NextRequest('https://example.test/', { method: 'POST' });
  const answers = [
    await notifications.POST(request(), { params: Promise.resolve({}) }),
    await letters.POST(request(), { params: Promise.resolve({ id: 'a' }) }),
  ];
  return answers.map(({ status }) => status);
};

test('both kinds of test mail stop at the same limit', async () => {
  withinLimit.mockResolvedValue(true);
  expect(await testBoth()).toEqual([200, 200]);
  withinLimit.mockResolvedValue(false);
  expect(await testBoth()).toEqual([429, 429]);
  expect(sendTestMail).toHaveBeenCalledOnce();
  expect(testLetter).toHaveBeenCalledOnce();
  expect(new Set(withinLimit.mock.calls.map(([, { action }]) => action)).size).toBe(1);
});
