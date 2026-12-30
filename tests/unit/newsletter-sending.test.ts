import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const { rpc, sendMail, readPublicUpdates, Refused } = vi.hoisted(() => ({
  rpc: vi.fn(),
  sendMail: vi.fn(),
  readPublicUpdates: vi.fn(),
  Refused: class extends Error {},
}));
vi.mock('@/lib/supabase/service', () => ({ createServiceSupabaseClient: () => ({ rpc }) }));
vi.mock('@/lib/supabase/visitor', () => ({ createVisitorSupabaseClient: () => 'visitor' }));
vi.mock('@/lib/public-updates', () => ({ readPublicUpdates }));
vi.mock('@/lib/server/send-mail', () => ({ canSendMail: () => true, sendMail, RefusedMailError: Refused }));

const { sendNewsletters } = await import('@/lib/server/newsletter-sending');

const reader = (id: string) => ({
  newsletter_id: 'letter',
  subscriber_id: id,
  email: `${id}@example.test`,
  token: id,
  subject: 'Hello',
  body: 'Hello',
});
const answers: Record<string, unknown> = {};
const callsOf = (name: string) => rpc.mock.calls.filter(([called]) => called === name).map(([, values]) => values);

beforeEach(() => {
  answers.news_due = null;
  answers.next_deliveries = [];
  rpc.mockImplementation(async (name: string) => ({ data: answers[name] ?? null, error: null }));
});
afterEach(() => vi.resetAllMocks());

test('sends what became public in the period, as a visitor sees it', async () => {
  answers.news_due = { since: '2026-12-21T07:00:00+00:00', until: '2026-12-28T07:00:00+00:00' };
  const item = (title: string, happenedAt: string) => ({ title, happenedAt, summary: '', path: '/', parent: null });
  readPublicUpdates.mockResolvedValue({
    updates: [
      item('Later', '2026-12-29T00:00:00Z'),
      item('New', '2026-12-27T00:00:00Z'),
      item('Old', '2026-12-20T00:00:00Z'),
    ],
  });
  await sendNewsletters();
  expect(readPublicUpdates.mock.calls[0][0]).toBe('visitor');
  expect(callsOf('send_news')).toEqual([
    { p_until: '2026-12-28T07:00:00+00:00', p_subject: 'New', p_body: 'New\nhttp://localhost:3000/' },
  ]);
});

test('a period without news is done without a letter', async () => {
  answers.news_due = { since: '2026-12-21T07:00:00+00:00', until: '2026-12-28T07:00:00+00:00' };
  readPublicUpdates.mockResolvedValue({ updates: [] });
  await sendNewsletters();
  expect(callsOf('send_news')).toEqual([{ p_until: '2026-12-28T07:00:00+00:00', p_subject: null, p_body: null }]);
});

test('goes on after a reader whose address is refused', async () => {
  answers.next_deliveries = [reader('a'), reader('b')];
  sendMail.mockRejectedValueOnce(new Refused());
  await sendNewsletters();
  expect(callsOf('finish_delivery')).toMatchObject([
    { p_subscriber: 'a', p_refused: true },
    { p_subscriber: 'b', p_refused: false },
  ]);
});

test('stops when the mail service has a problem, and marks nothing as sent', async () => {
  answers.next_deliveries = [reader('a'), reader('b')];
  sendMail.mockRejectedValueOnce(new Error('quota'));
  await expect(sendNewsletters()).rejects.toThrow('quota');
  expect(callsOf('finish_delivery')).toEqual([]);
});
