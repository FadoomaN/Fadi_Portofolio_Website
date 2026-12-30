const LONGEST_WAIT = 8_000;

/**
 * Gives up when the database does not answer, so that a visitor sees the error page instead of waiting.
 * The error is an AbortError, because the Supabase client asks again after every other kind.
 */
export const fetchInTime: typeof fetch = async (address, options) => {
  const giveUp = new AbortController();
  const timer = setTimeout(() => giveUp.abort(), LONGEST_WAIT);
  const signals = [giveUp.signal, options?.signal].filter((signal) => signal instanceof AbortSignal);
  try {
    return await fetch(address, { ...options, signal: AbortSignal.any(signals) });
  } finally {
    clearTimeout(timer);
  }
};
