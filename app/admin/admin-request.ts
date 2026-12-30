type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Sent as JSON, or as it is when it holds a file. */
  body?: unknown;
  signal?: AbortSignal;
  /** The part the answer must hold. A success without it counts as a failure. */
  expects?: string;
  /** Lets the request finish after the page is closed. Browsers allow this up to 64 KB. */
  keepalive?: boolean;
};

type Details = { status?: number; code?: string; field?: string; current?: unknown };

/** `message` can be shown to the owner. A failure without a status never reached the server. */
export class AdminRequestError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly field?: string;
  /** What is stored now, when somebody else changed it. */
  readonly current?: unknown;

  constructor(message: string, { status, code, field, current }: Details = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
    this.current = current;
  }
}

/**
 * Calls an admin API route and returns its answer. Every failure is thrown as an AdminRequestError.
 * `failure` says what did not happen, such as "The profile was not saved."
 */
export async function adminRequest<T>(
  path: string,
  failure: string,
  { method = 'POST', body, signal, expects, keepalive }: Options = {},
): Promise<T> {
  const isFile = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      signal,
      keepalive,
      ...(isFile
        ? { body }
        : body === undefined
          ? {}
          : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch (reason) {
    if (signal?.aborted) throw reason;
    throw new AdminRequestError(`Connection unavailable. ${failure}`);
  }
  // A proxy or a crashed server answers with a page instead of JSON.
  const result = (await response.json().catch(() => null)) as (T & Record<string, unknown>) | null;
  const { status } = response;
  if (status === 401) {
    throw new AdminRequestError(
      `Your sign-in has ended. ${failure} Sign in again in another tab, then try once more here.`,
      { status, code: 'session' },
    );
  }
  if (!response.ok || !result || (expects && !result[expects])) {
    const { error, ...details } = (result ?? {}) as Details & { error?: string };
    throw new AdminRequestError(error || failure, { ...details, status });
  }
  return result;
}

/** Stores an image and returns its address. */
export async function uploadMedia(file: File) {
  const body = new FormData();
  body.set('file', file);
  const { url } = await adminRequest<{ url: string }>('/api/admin/media', 'The image could not be uploaded.', {
    body,
    expects: 'url',
  });
  return url;
}

export const errorMessage = (reason: unknown) =>
  reason instanceof Error ? reason.message : 'Something went wrong. Try again.';
