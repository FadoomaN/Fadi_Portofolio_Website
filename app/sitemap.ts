import type { MetadataRoute } from 'next';
import { listPublicPages } from '@/lib/public-pages';
import { siteAddress } from '@/lib/site-url';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = await listPublicPages();
  return pages.map(({ path, changedAt }) => ({ url: siteAddress(path), lastModified: changedAt }));
}
