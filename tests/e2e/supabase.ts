import { execFileSync } from 'node:child_process';

export type LocalSupabase = { url: string; publishableKey: string; secretKey: string };

/** Reads the running local stack's generated keys, so none are stored in the repository. */
export function localSupabase(): LocalSupabase {
  const status = JSON.parse(
    execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    }),
  );
  return assertLocal({ url: status.API_URL, publishableKey: status.PUBLISHABLE_KEY, secretKey: status.SECRET_KEY });
}

function assertLocal(stack: LocalSupabase) {
  if (!['localhost', '127.0.0.1'].includes(new URL(stack.url).hostname)) {
    throw new Error('End-to-end tests only run against a local Supabase.');
  }
  return stack;
}
