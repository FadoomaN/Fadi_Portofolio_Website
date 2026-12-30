const LONGEST_WAIT = 8_000;
/** Sending an image takes time too, also when the storage answers at once. */
const LONGEST_FILE_WAIT = 60_000;

const addressOf = (target: Parameters<typeof fetch>[0]) => (target instanceof Request ? target.url : String(target));

/**
 * Gives up when Supabase does not answer, so that a visitor sees the error page instead of waiting.
 * The error is an AbortError, because the Supabase client asks again after every other kind.
 */
export const fetchInTime: typeof fetch = async (target, options) => {
  const isFile = addressOf(target).includes('/storage/v1/object');
  const giveUp = new AbortController();
  const timer = setTimeout(() => giveUp.abort(), isFile ? LONGEST_FILE_WAIT : LONGEST_WAIT);
  const signals = [giveUp.signal, options?.signal].filter((signal) => signal instanceof AbortSignal);
  try {
    return await fetch(target, { ...options, signal: AbortSignal.any(signals) });
  } finally {
    clearTimeout(timer);
  }
};
