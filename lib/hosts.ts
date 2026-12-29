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

/** Returns a path on this site, or `/` when the value would lead anywhere else. */
export function localPath(value: string | null) {
  const base = 'http://this-site.invalid';
  if (!value?.startsWith('/') || !URL.canParse(value, base)) return '/';
  const url = new URL(value, base);
  // The path itself can still start with two slashes, which a browser reads as another host.
  return url.origin === base ? `/${url.pathname.replace(/^\/+/, '')}${url.search}` : '/';
}
