import { createHmac } from 'node:crypto';
import { createServiceSupabaseClient } from '@/lib/supabase/service';

export type RequestLimit = { action: string; limit: number; seconds: number };

/**
 * The visitor's address as Nginx reports it. Without X-Real-IP, the last
 * X-Forwarded-For entry is the only one a visitor cannot choose.
 */
export function clientAddress(request: Request) {
  return request.headers.get('x-real-ip')?.trim()
    || request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()
    || 'unknown';
}

const clientKey = (request: Request) =>
  createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').update(clientAddress(request)).digest('hex');

/**
 * Counts this request and returns whether the visitor's address is still within the limit.
 * Throws when it cannot be counted, so the caller decides whether to go on.
 */
export async function withinLimit(request: Request, { action, limit, seconds }: RequestLimit) {
  const { data, error } = await createServiceSupabaseClient().rpc('reserve_request', {
    p_action: action, p_client: clientKey(request), p_limit: limit, p_seconds: seconds,
  });
  if (error) throw new Error(`The request could not be counted: ${error.message}`);
  return data === true;
}

/** Starts the count again, for example after a correct password. */
export async function clearLimit(request: Request, { action }: RequestLimit) {
  const { error } = await createServiceSupabaseClient()
    .from('request_limits').delete().eq('action', action).eq('client', clientKey(request));
  if (error) console.error('The request count could not be cleared.', error.message);
}
