// Enough for the longest message of the contact form in any alphabet.
const MAX_BYTES = 24_000;

/** The request holds more text than any form of this website. */
export class TooLongError extends Error {}

/** Stops at the limit, because a request does not have to tell its length in advance. */
async function readText(request: Request) {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.length;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new TooLongError('The text is too long.');
    }
    text += decoder.decode(part.value, { stream: true });
  }
  return text + decoder.decode();
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const value: unknown = JSON.parse(await readText(request));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid JSON object');
  return value as Record<string, unknown>;
}
