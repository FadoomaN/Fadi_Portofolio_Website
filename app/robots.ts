import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { isAdminHost } from '@/lib/hosts';
import { siteAddress } from '@/lib/site-url';

/** What search engines may read. The admin host has nothing for them. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get('host') ?? '';
  if (isAdminHost(host)) return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' }, sitemap: siteAddress('/sitemap.xml') };
}
