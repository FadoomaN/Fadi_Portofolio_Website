import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { createServiceSupabaseClient } from '@/lib/supabase/service';
import { tellEarlierAddress, warnOwner } from '@/lib/server/owner-notifications';

type Database = ReturnType<typeof createServiceSupabaseClient>;
const stored = { email: 'new@example.test', earlier_email: 'old@example.test', tell_earlier: true };
const update = vi.fn((change: object) => void Object.assign(stored, change));
const db = {
  from: () => ({
    select: () => ({ eq: () => ({ single: async () => ({ data: { ...stored }, error: null }) }) }),
    update: (change: object) => ({ eq: async () => ({ data: update(change), error: null }) }),
  }),
} as unknown as Database;

const service = vi.fn();
const mailedTo = () => service.mock.calls.map(([, { body }]) => JSON.parse(body).to[0]);
const warn = () => warnOwner(db, { subject: 'Hello', text: 'Hello', key: 'a' });

beforeEach(() => {
  Object.assign(stored, { email: 'new@example.test', earlier_email: 'old@example.test', tell_earlier: true });
  service.mockImplementation(async () => new Response('{}'));
  vi.stubGlobal('fetch', service);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

test('a warning goes to both addresses until the earlier one was told', async () => {
  await warn();
  await tellEarlierAddress(db);
  await warn();
  expect(mailedTo()).toEqual(['old@example.test', 'new@example.test', 'old@example.test', 'new@example.test']);
});

test('an address that is refused does not hold back the other mail', async () => {
  service.mockImplementation(async (_, { body }) =>
    JSON.parse(body).to[0] === 'new@example.test'
      ? Response.json({ message: 'Invalid `to` field.' }, { status: 422 })
      : new Response('{}'),
  );
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await expect(warn()).resolves.toBeUndefined();
  expect(mailedTo()).toContain('old@example.test');
});

test('the earlier address is told later when the mail fails', async () => {
  service.mockImplementationOnce(async () => new Response('{}', { status: 500 }));
  await expect(tellEarlierAddress(db)).rejects.toThrow('500');
  expect(stored.tell_earlier).toBe(true);
  await tellEarlierAddress(db);
  expect(stored.tell_earlier).toBe(false);
});

test('the address in the settings of the server is told as well', async () => {
  vi.stubEnv('CONTACT_RECIPIENT_EMAIL', 'server@example.test');
  Object.assign(stored, { earlier_email: null });
  await tellEarlierAddress(db);
  expect(mailedTo()).toEqual(['server@example.test']);
});

test('the first address of all is done without a mail, so that the next change is noticed', async () => {
  Object.assign(stored, { earlier_email: null });
  await tellEarlierAddress(db);
  expect(service).not.toHaveBeenCalled();
  expect(stored.tell_earlier).toBe(false);
});
