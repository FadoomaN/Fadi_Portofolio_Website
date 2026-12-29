import type { NextConfig } from 'next';
import { ADMIN_ORIGIN } from './lib/hosts';

// The host name selects which pages an address leads to. It is not access control.
const onAdminHost = [{ type: 'host' as const, value: 'admin\\..+' }];
const onPublicHost = [{ type: 'host' as const, value: '(?:www\\.)?fadialhazim\\.com' }];

const nextConfig: NextConfig = {
  poweredByHeader: false,

  // `/admin` is where the pages live internally. Visitors use the admin host instead.
  redirects: async () => [
    { source: '/admin/:path*', has: onAdminHost, destination: '/', permanent: false },
    { source: '/admin/:path*', has: onPublicHost, destination: ADMIN_ORIGIN, permanent: false },
  ],

  // Before the public pages, which use some of the same paths. `/news/<slug>` stays a public article.
  rewrites: async () => ({
    beforeFiles: [
      { source: '/', has: onAdminHost, destination: '/admin' },
      { source: '/news', has: onAdminHost, destination: '/admin/news' },
      {
        source: '/:section(profile|about|threads|career|contact|security)/:rest*',
        has: onAdminHost,
        destination: '/admin/:section/:rest*',
      },
    ],
    afterFiles: [],
    fallback: [],
  }),
};

export default nextConfig;
