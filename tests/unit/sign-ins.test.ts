import { afterEach, beforeEach, expect, test, vi } from 'vitest';

type Row = { has_code: boolean; mailed_at: string | null; signed_in_at: string } & Record<string, unknown>;
const { rpc, sendMail, tellEarlierAddress, table } = vi.hoisted(() => ({
  rpc: vi.fn(),
  sendMail: vi.fn(),
  tellEarlierAddress: vi.fn(),
  table: { rows: [] as Row[] },
}));

/** As much of a query as sign-ins.ts uses, over rows in memory. */
function query() {
  let rows = table.rows;
  let change: object | null = null;
  const keep = (test: (row: Row) => boolean) => {
    rows = rows.filter(test);
    return steps;
  };
  const steps = {
    select: () => steps,
    order: () => steps,
    limit: () => steps,
    update: (values: object) => {
      change = values;
      return steps;
    },
    is: (column: string, value: unknown) => keep((row) => row[column] === value),
    eq: (column: string, value: unknown) => keep((row) => row[column] === value),
    gt: (column: string, value: string) => keep((row) => row[column] !== null && String(row[column]) > value),
    then: (answer: (value: unknown) => unknown) => {
      if (change) for (const row of rows) Object.assign(row, change);
      return Promise.resolve({ data: rows.map((row) => ({ ...row })), error: null }).then(answer);
    },
  };
  return steps;
}
vi.mock('@/lib/supabase/service', () => ({ createServiceSupabaseClient: () => ({ rpc, from: query }) }));
vi.mock('@/lib/server/send-mail', () => ({ canSendMail: () => true }));
vi.mock('@/lib/server/owner-notifications', () => ({
  warnOwner: (_: unknown, mail: unknown) => sendMail(mail),
  tellEarlierAddress,
}));
vi.mock('@/lib/server/find-place', () => ({ findPlace: async () => 'Malmö, Sweden' }));

const { recordSignIn, reportSignIns } = await import('@/lib/server/sign-ins');

const NOW = new Date('2026-12-30T15:00:00Z');
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();
const row = (id: string, has_code: boolean, signed_in_at: string, mailed_at: string | null = null): Row => ({
  session_id: id,
  has_code,
  signed_in_at,
  mailed_at,
  address: '192.0.2.1',
  place: null,
  browser: null,
});

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  rpc.mockResolvedValue({ data: null, error: null });
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

test('tells the owner once about a sign-in, with everything that is known', async () => {
  table.rows = [row('a', true, minutesAgo(0))];
  await reportSignIns();
  await reportSignIns();
  expect(sendMail).toHaveBeenCalledOnce();
  const mail = sendMail.mock.calls[0][0];
  expect(mail).toMatchObject({ key: 'sign-in/a', subject: 'New sign-in to your admin from Malmö, Sweden' });
  expect(mail.text).toContain('30 December 2026 at 16:00:00');
  expect(mail.text).toContain('IP address: 192.0.2.1');
  expect(mail.text).toContain('/security');
  expect(table.rows[0].place).toBe('Malmö, Sweden');
});

test('sends the mail later when it failed', async () => {
  table.rows = [row('a', true, minutesAgo(1))];
  sendMail.mockRejectedValueOnce(new Error('down'));
  await expect(reportSignIns()).rejects.toThrow('down');
  expect(table.rows[0].mailed_at).toBeNull();
  await reportSignIns();
  expect(table.rows[0].mailed_at).not.toBeNull();
});

test('warns about a password without a code, but gives the owner time to enter it', async () => {
  table.rows = [row('a', false, minutesAgo(5))];
  await reportSignIns();
  expect(sendMail).not.toHaveBeenCalled();
  table.rows = [row('a', false, minutesAgo(11)), row('b', false, minutesAgo(12))];
  await reportSignIns();
  expect(sendMail).toHaveBeenCalledOnce();
  expect(sendMail.mock.calls[0][0].text).toContain('They did not get in');
});

test('repeated attempts do not fill the inbox, and never hold back the mail about a sign-in', async () => {
  table.rows = [
    row('old', false, minutesAgo(90), minutesAgo(80)),
    row('new', false, minutesAgo(20)),
    row('in', true, minutesAgo(1)),
  ];
  await reportSignIns();
  expect(sendMail.mock.calls.map(([{ key }]) => key)).toEqual(['sign-in/in']);
});

test('a failure never reaches the sign-in', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  rpc.mockResolvedValue({ data: null, error: { message: 'down' } });
  await expect(recordSignIn(new Headers(), 'a', true)).resolves.toBeUndefined();
  expect(log).toHaveBeenCalledOnce();
});

test('two pages that open at the same time send one mail', async () => {
  table.rows = [row('a', true, minutesAgo(0))];
  await Promise.all([recordSignIn(new Headers(), 'a', true), recordSignIn(new Headers(), 'a', true)]);
  expect(sendMail).toHaveBeenCalledOnce();
});

test('the earlier address is told after the sign-ins, so that it gets those as well', async () => {
  table.rows = [row('a', true, minutesAgo(0))];
  await reportSignIns();
  expect(sendMail.mock.invocationCallOrder[0]).toBeLessThan(tellEarlierAddress.mock.invocationCallOrder[0]);
  table.rows = [row('b', true, minutesAgo(0))];
  sendMail.mockRejectedValueOnce(new Error('down'));
  await expect(reportSignIns()).rejects.toThrow('down');
  expect(tellEarlierAddress).toHaveBeenCalledOnce();
});
