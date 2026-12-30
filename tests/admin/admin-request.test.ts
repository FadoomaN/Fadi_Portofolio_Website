import { afterEach, expect, test, vi } from 'vitest';
import { adminRequest, uploadMedia } from '@/app/admin/admin-request';

const answer = (body: string, status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(body, { status })),
  );
const save = () =>
  adminRequest<{ id: string }>('/api/admin/items', 'The news post was not saved.', { body: { title: 'x' } });

afterEach(() => vi.unstubAllGlobals());

test('returns the answer of a successful request', async () => {
  answer('{"id":"1"}');
  expect(await save()).toEqual({ id: '1' });
});

test('shows the reason given by the server', async () => {
  answer('{"error":"That URL slug is already in use."}', 400);
  await expect(save()).rejects.toThrow('That URL slug is already in use.');
});

test('says what was not saved when the answer is an error page or empty', async () => {
  answer('<html>502 Bad Gateway</html>', 502);
  await expect(save()).rejects.toThrow('The news post was not saved.');
  answer('<html>Sign in</html>');
  await expect(save()).rejects.toThrow('The news post was not saved.');
});

test('says what was not saved when the connection drops', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }),
  );
  await expect(save()).rejects.toThrow('Connection unavailable. The news post was not saved.');
});

test('explains how to continue when the sign-in has ended', async () => {
  answer('{"error":"Your session has expired."}', 401);
  await expect(save()).rejects.toThrow(/sign-in has ended.*not saved.*another tab/);
});

test('an upload without an address is a failure', async () => {
  answer('{"ok":true}');
  await expect(uploadMedia(new File(['x'], 'a.png', { type: 'image/png' }))).rejects.toThrow('could not be uploaded');
});

test('a success without the saved record is a failure', async () => {
  answer('{"ok":true}');
  await expect(adminRequest('/api/admin/items', 'The news post was not saved.', { expects: 'post' })).rejects.toThrow(
    'was not saved',
  );
});
