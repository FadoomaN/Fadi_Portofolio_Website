import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const { rpc, update, ownerAddress } = vi.hoisted(() => ({ rpc: vi.fn(), update: vi.fn(), ownerAddress: vi.fn() }));
vi.mock('@/lib/supabase/service', () => ({
  createServiceSupabaseClient: () => ({ rpc, from: () => ({ update: (row: unknown) => ({ eq: () => update(row) }) }) }),
}));
vi.mock('@/lib/server/owner-notifications', () => ({ ownerAddress }));

const { sendWeeklySummary, writeSummary } = await import('@/lib/server/weekly-summary');
const UNTIL = '2026-12-28T07:00:00+00:00';
const karate = { title: 'Karate', likes: 2, dislikes: 0, comments: 1, waiting: 1 };
const chess = { title: 'Chess', likes: 1, dislikes: 1, comments: 0, waiting: 0 };

beforeEach(() => {
  vi.stubEnv('RESEND_API_KEY', 'placeholder');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}')),
  );
  rpc.mockResolvedValue({ data: { until: UNTIL, pages: [karate], polls: [] }, error: null });
  update.mockResolvedValue({ data: null, error: null });
  ownerAddress.mockResolvedValue('owner@example.test');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

test('says what is new in all and for each story', () => {
  const { subject, text } = writeSummary([karate, chess], [{ question: 'Tea or coffee?', answers: 3, waiting: 1 }]);
  expect(subject).toBe('This week on your site: 1 comment, 3 likes, 1 dislike, 3 answers');
  expect(text).toContain('Karate: 1 comment, 2 likes\nChess: 1 like, 1 dislike\nTea or coffee?: 3 answers');
  expect(text).toContain('Waiting for you to read: 2');
});

test('sends the mail before it marks the week as done', async () => {
  await sendWeeklySummary();
  const [, request] = vi.mocked(fetch).mock.calls[0];
  expect(JSON.parse(String(request?.body)).to).toEqual(['owner@example.test']);
  expect(request?.headers).toMatchObject({ 'Idempotency-Key': `weekly-summary/${UNTIL}` });
  expect(update).toHaveBeenCalledWith({ summarized_until: UNTIL });
});

test('tries again later when the mail fails', async () => {
  vi.mocked(fetch).mockResolvedValue(new Response('{}', { status: 500 }));
  await expect(sendWeeklySummary()).rejects.toThrow('500');
  expect(update).not.toHaveBeenCalled();
});

test('a quiet week gets no mail, and is done', async () => {
  rpc.mockResolvedValue({ data: { until: UNTIL, pages: [], polls: [] }, error: null });
  await sendWeeklySummary();
  expect(fetch).not.toHaveBeenCalled();
  expect(update).toHaveBeenCalledOnce();
});

test('does nothing when no summary is due, or without the mail service', async () => {
  rpc.mockResolvedValue({ data: null, error: null });
  await sendWeeklySummary();
  vi.stubEnv('RESEND_API_KEY', '');
  await sendWeeklySummary();
  expect(rpc).toHaveBeenCalledOnce();
  expect(update).not.toHaveBeenCalled();
});
