import { createVisitorSupabaseClient } from '@/lib/supabase/visitor';
import { runRegularly } from './run-regularly';

/** Supabase pauses a free project after a week without "a few user requests to the database each day". */
const EVERY = 2 * 60 * 60_000;

/** Reads one ID through the API, with the rights of a visitor. Throws when the database does not answer. */
export async function readFromDatabase() {
  const { error } = await createVisitorSupabaseClient().from('about_content').select('id').limit(1);
  if (error) throw new Error(error.message);
}

/** Works for as long as the application runs, also when nobody visits the site. */
export function keepDatabaseAwake() {
  runRegularly('Keeping the database awake', EVERY, readFromDatabase);
}
