import { beforeEach, expect, test, vi } from 'vitest';
import { feedbackReady, refuseSpam, verifyHuman } from '@/lib/server/form-checks';

const siteverify = vi.fn<typeof fetch>();
const answer = (result: object) => siteverify.mockResolvedValue(Response.json(result));

beforeEach(() => {
  siteverify.mockReset();
  vi.stubGlobal('fetch', siteverify);
  for (const name of ['TURNSTILE_SECRET_KEY', 'NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'SUPABASE_SERVICE_ROLE_KEY'])
    vi.stubEnv(name, 'test-only');
});

test('feedback needs every key', () => {
  expect(feedbackReady()).toBe(true);
  vi.stubEnv('TURNSTILE_SECRET_KEY', '');
  expect(feedbackReady()).toBe(false);
});

test('criticism is welcome, a pile of links is not', () => {
  const links = 'https://one.example https://two.example https://three.example';
  refuseSpam('Reader', 'I disagree. The explanation is bad and needs work.');
  refuseSpam('I strongly disagree with you.');
  for (const spam of [links, 'a'.repeat(20), 'bell\u0007']) {
    expect(() => refuseSpam('Reader', spam)).toThrow(expect.objectContaining({ status: 422 }));
  }
  expect(siteverify).not.toHaveBeenCalled();
});

test('the bot check must succeed for this site and this form', async () => {
  answer({ success: true, hostname: 'localhost', action: 'comment' });
  await verifyHuman('token', 'localhost', 'comment');
  expect(siteverify.mock.calls[0][0]).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
});

test.each([
  ['a failed check', { success: false }, 'localhost'],
  ['another host', { success: true, hostname: 'localhost', action: 'comment' }, 'fadialhazim.com'],
  ['a host that is not ours', { success: true, hostname: 'wrong.example', action: 'comment' }, 'wrong.example'],
  ['another form', { success: true, hostname: 'localhost', action: 'contact' }, 'localhost'],
])('refuses %s', async (_name, result, hostname) => {
  answer(result);
  await expect(verifyHuman('token', hostname, 'comment')).rejects.toMatchObject({ status: 400 });
});
