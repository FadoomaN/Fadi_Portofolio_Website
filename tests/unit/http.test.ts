import { expect, test } from 'vitest';
import { readJsonObject, TooLongError } from '@/lib/http';

/** A request that arrives in parts and doesn't tell its length. */
function requestInParts(parts: Uint8Array[]) {
  let sent = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent < parts.length) controller.enqueue(parts[sent++]);
      else controller.close();
    },
  });
  const options = { method: 'POST', body, duplex: 'half' } as RequestInit;
  return { request: new Request('https://example.test', options), partsSent: () => sent };
}

test('a letter that is split between two parts is read as one', async () => {
  const bytes = new TextEncoder().encode('{"name":"Åsa"}');
  const { request } = requestInParts([bytes.slice(0, 10), bytes.slice(10)]);
  expect(await readJsonObject(request)).toEqual({ name: 'Åsa' });
});

test('reading stops when the text is too long', async () => {
  const parts = Array.from({ length: 100 }, () => new Uint8Array(10_000).fill(32));
  const { request, partsSent } = requestInParts(parts);
  await expect(readJsonObject(request)).rejects.toThrow(TooLongError);
  expect(partsSent()).toBeLessThan(6);
});

test.each(['', 'null', '[]', '"text"', '{'])('%j is not a form', async (body) => {
  await expect(readJsonObject(new Request('https://example.test', { method: 'POST', body }))).rejects.toThrow();
});
