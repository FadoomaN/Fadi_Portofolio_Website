/** Served by the same application, on a second address. */
export const ADMIN_ORIGIN = 'https://admin.fadialhazim.com';

/**
 * The host name the browser asked for. Behind a reverse proxy, `request.url`
 * holds the server's own address instead.
 */
export function requestHostname(request: Request) {
  return (request.headers.get('host') ?? '').replace(/:\d+$/, '').toLowerCase();
}

/** `admin.localhost` works too, for local development. This is routing, not access control. */
export const isAdminHost = (hostname: string) => hostname.startsWith('admin.');

/** The address the browser used, such as `https://fadialhazim.com`. */
export const requestOrigin = (request: Request) =>
  `${new URL(request.url).protocol}//${request.headers.get('host') ?? ''}`;

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', 'admin.localhost']);
const SITE_HOSTNAMES = new Set(['fadialhazim.com', 'www.fadialhazim.com', 'admin.fadialhazim.com', ...LOCAL_HOSTNAMES]);

/** Whether a host name is ours, however the request reached the server. */
export const isSiteHostname = (hostname: string) => SITE_HOSTNAMES.has(hostname);

/**
 * Where links in sign-in mail lead. The Host header picks the address only on a
 * development computer, so a request cannot place another site in the mail.
 */
export function signInOrigin(request: Request) {
  const hostname = requestHostname(request);
  const hasPort = /:\d+$/.test(request.headers.get('host') ?? '');
  const isDevelopment = LOCAL_HOSTNAMES.has(hostname) || (`https://${hostname}` === ADMIN_ORIGIN && hasPort);
  return isDevelopment ? requestOrigin(request) : ADMIN_ORIGIN;
}
