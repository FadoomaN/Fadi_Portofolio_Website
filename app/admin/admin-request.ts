type Options = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  /** Sent as JSON, or as it is when it holds a file. */
  body?: unknown;
  signal?: AbortSignal;
  /** The part the answer must hold. A success without it counts as a failure. */
  expects?: string;
};

/**
 * Calls an admin API route and returns its answer. Every failure is thrown as an Error whose message
 * can be shown to the owner. `failure` says what did not happen, such as "The profile was not saved."
 */
export async function adminRequest<T>(path: string, failure: string, { method = 'POST', body, signal, expects }: Options = {}): Promise<T> {
  const isFile = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      signal,
      ...(isFile ? { body } : body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch (reason) {
    if (signal?.aborted) throw reason;
    throw new Error(`Connection unavailable. ${failure}`);
  }
  // A proxy or a crashed server answers with a page instead of JSON.
  const result = await response.json().catch(() => null) as (T & { error?: string } & Record<string, unknown>) | null;
  if (response.status === 401) throw new Error(`Your sign-in has ended. ${failure} Sign in again in another tab, then try once more here.`);
  if (!response.ok || !result || (expects && !result[expects])) throw new Error(result?.error || failure);
  return result;
}

/** Stores an image and returns its address. */
export async function uploadMedia(file: File) {
  const body = new FormData();
  body.set('file', file);
  const { url } = await adminRequest<{ url: string }>('/api/admin/media', 'The image could not be uploaded.', { body, expects: 'url' });
  return url;
}

export const errorMessage = (reason: unknown) => reason instanceof Error ? reason.message : 'Something went wrong. Try again.';
