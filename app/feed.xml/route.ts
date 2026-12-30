import { writeFeed } from '@/lib/feed';
import { loadPublicUpdates } from '@/lib/public-updates';
import { loadSiteDetails } from '@/lib/site-settings';

const ITEMS = 30;

export async function GET() {
  const [site, { updates }] = await Promise.all([loadSiteDetails(), loadPublicUpdates({ limit: ITEMS })]);
  const title = site?.title || 'Fadi Al Hazim';
  const description = site?.description || 'News, projects and stories from Fadi Al Hazim.';
  return new Response(writeFeed({ title, description }, updates), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
