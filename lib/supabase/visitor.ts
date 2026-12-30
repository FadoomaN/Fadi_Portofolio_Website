import { createClient } from '@supabase/supabase-js';
import { getSupabaseEnv } from './env';
import { fetchInTime } from './fetch-in-time';

/** Reads what every visitor may read, for work that the application starts by itself. */
export function createVisitorSupabaseClient() {
  const { url, publishableKey } = getSupabaseEnv();
  return createClient(url, publishableKey, { auth: { persistSession: false }, global: { fetch: fetchInTime } });
}
