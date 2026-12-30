import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { RefusedMailError, sendMail } from '@/lib/server/send-mail';

const answer = (status: number, message = '') =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ message }, { status })),
  );
const send = (subject = 'Hello') => sendMail({ to: 'reader@example.test', subject, text: 'Hello', key: 'a' });

beforeEach(() => vi.stubEnv('RESEND_API_KEY', 'placeholder'));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test('a mail that was sent before counts as sent', async () => {
  answer(409);
  await expect(send()).resolves.toBeUndefined();
});

test('only a wrong address is the fault of the reader', async () => {
  answer(422, 'Invalid `to` field.');
  await expect(send()).rejects.toThrow(RefusedMailError);
  for (const [status, message] of [
    [400, 'API key is invalid'],
    [422, 'Invalid `from` field.'],
    [429, 'You have reached your daily email sending quota.'],
  ] as const) {
    answer(status, message);
    const failure = await send().catch((reason) => reason);
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(RefusedMailError);
  }
});

test('another name keeps the address that the mail service knows', async () => {
  answer(200);
  vi.stubEnv('CONTACT_FROM_EMAIL', 'Contact <mail@example.test>');
  await sendMail({ to: 'reader@example.test', fromName: 'Owner', subject: 'Hello', text: 'Hello', key: 'a' });
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body)).from).toBe('Owner <mail@example.test>');
});

test('a subject is one line', async () => {
  answer(200);
  await send('Hello\r\nBcc: other@example.test');
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body)).subject).toBe('Hello Bcc: other@example.test');
});
