import { createClient } from '@supabase/supabase-js';
import { getSupabaseEnv } from '@/lib/supabase/env';
import { fetchInTime } from '@/lib/supabase/fetch-in-time';

/** Supabase pauses a free project after a week without "a few user requests to the database each day". */
const EVERY = 2 * 60 * 60_000;

/** Reads one ID through the API, with the rights of a visitor. Throws when the database does not answer. */
export async function readFromDatabase() {
  const { url, publishableKey } = getSupabaseEnv();
  const db = createClient(url, publishableKey, { auth: { persistSession: false }, global: { fetch: fetchInTime } });
  const { error } = await db.from('about_content').select('id').limit(1);
  if (error) throw new Error(error.message);
}

/** Works for as long as the application runs, also when nobody visits the site. */
export function keepDatabaseAwake() {
  const read = () =>
    readFromDatabase().catch((reason) => console.error('The database could not be kept awake', reason));
  void read();
  // The timer must not keep a process alive that is stopping.
  setInterval(read, EVERY).unref();
}
