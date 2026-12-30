import { execFileSync } from 'node:child_process';
import type { NextConfig } from 'next';
import { ADMIN_ORIGIN } from './lib/hosts';

// The host name selects which pages an address leads to. It is not access control.
const onAdminHost = [{ type: 'host' as const, value: 'admin\\..+' }];
const onPublicHost = [{ type: 'host' as const, value: '(?:www\\.)?fadialhazim\\.com' }];

/** The commit being built, for the diagnostics page. Empty when it is built outside a Git checkout. */
function readCommit() {
  try {
    return execFileSync('git', ['rev-parse', '--short=10', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

const nextConfig: NextConfig = {
  env: { BUILD_COMMIT: readCommit() },
  poweredByHeader: false,

  // The content security policy is set in proxy.ts, because it differs per request.
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        // Browsers remember this and refuse plain http. Raise it once a renewed certificate has proven itself.
        { key: 'Strict-Transport-Security', value: 'max-age=2592000' },
      ],
    },
  ],

  // `/admin` is where the pages live internally. Visitors use the admin host instead.
  redirects: async () => [
    // Addresses of the earlier editors.
    { source: '/news', has: onAdminHost, destination: '/content/news', permanent: false },
    { source: '/threads/projects', has: onAdminHost, destination: '/content/project', permanent: false },
    { source: '/admin/:path*', has: onAdminHost, destination: '/', permanent: false },
    { source: '/admin/:path*', has: onPublicHost, destination: ADMIN_ORIGIN, permanent: false },
    // Sessions belong to one host, so signing in on the public one would lead nowhere.
    {
      source: '/:page(login|authenticator|reset-password)',
      has: onPublicHost,
      destination: `${ADMIN_ORIGIN}/:page`,
      permanent: false,
    },
  ],

  // Before the public pages, which use some of the same paths. `/news/<slug>` stays a public article.
  rewrites: async () => ({
    beforeFiles: [
      { source: '/', has: onAdminHost, destination: '/admin' },
      {
        source:
          '/:section(content|projects|media|preview|comments|notes|views|status|home|website|logo|notifications|newsletter|texts|profile|about|threads|career|contact|messages|security|edit)/:rest*',
        has: onAdminHost,
        destination: '/admin/:section/:rest*',
      },
    ],
    afterFiles: [],
    fallback: [],
  }),
};

export default nextConfig;
