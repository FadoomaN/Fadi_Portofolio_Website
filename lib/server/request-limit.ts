import { createHmac } from 'node:crypto';
import { isIPv6 } from 'node:net';
import { createServiceSupabaseClient } from '@/lib/supabase/service';

export type RequestLimit = { action: string; limit: number; seconds: number };

/**
 * The visitor's address as Nginx reports it. Without X-Real-IP, the last
 * X-Forwarded-For entry is the only one a visitor cannot choose.
 */
export function clientAddress(request: Request) {
  return (
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ||
    'unknown'
  );
}

/** One IPv6 connection holds a whole /64 of addresses, so those count as one visitor. */
export function clientNetwork(address: string) {
  // A server that listens for both kinds can report IPv4 as ::ffff:192.0.2.1.
  const ipv4 = /^::ffff:(\d+(?:\.\d+){3})$/i.exec(address)?.[1];
  if (ipv4 || !isIPv6(address)) return ipv4 ?? address;
  const [start, end] = new URL(`http://[${address.split('%')[0]}]`).hostname.slice(1, -1).split('::');
  const before = start ? start.split(':') : [];
  const after = end ? end.split(':') : [];
  const groups =
    end === undefined ? before : [...before, ...Array<string>(8 - before.length - after.length).fill('0'), ...after];
  return `${groups.slice(0, 4).join(':')}::/64`;
}

const clientKey = (request: Request) =>
  createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY ?? '')
    .update(clientNetwork(clientAddress(request)))
    .digest('hex');

/**
 * Counts this request and returns whether the visitor's address is still within the limit.
 * Throws when it cannot be counted, so the caller decides whether to go on.
 */
export async function withinLimit(request: Request, { action, limit, seconds }: RequestLimit) {
  const { data, error } = await createServiceSupabaseClient().rpc('reserve_request', {
    p_action: action,
    p_client: clientKey(request),
    p_limit: limit,
    p_seconds: seconds,
  });
  if (error) throw new Error(`The request could not be counted: ${error.message}`);
  return data === true;
}

/** Starts the count again, for example after a correct password. */
export async function clearLimit(request: Request, { action }: RequestLimit) {
  const { error } = await createServiceSupabaseClient()
    .from('request_limits')
    .delete()
    .eq('action', action)
    .eq('client', clientKey(request));
  if (error) console.error('The request count could not be cleared.', error.message);
}
