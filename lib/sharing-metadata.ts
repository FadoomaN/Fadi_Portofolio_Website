import type { Metadata } from 'next';
import { loadSiteDetails } from './site-settings';

const SITE_IMAGE = { url: '/og.png', width: 1200, height: 630, alt: 'Fadi Al Hazim — Creative Developer' };

/** What a shared link shows for a page that has no image or description of its own. */
export async function siteSharing() {
  const site = await loadSiteDetails();
  return {
    description: site?.description || 'Creative developer in Sweden.',
    image: site?.image ? { url: site.image.src, alt: site.image.alt } : SITE_IMAGE,
  };
}

type Shared = {
  title: string;
  /** The parts of the site that the page is in, from the nearest. They follow the title in the browser tab. */
  within: string[];
  description: string;
  path: string;
  image?: { src: string | null; alt?: string | null };
};

/** What the browser tab, search engines and shared links say about one page. */
export async function sharingMetadata({ title, within, path, image, ...page }: Shared): Promise<Metadata> {
  const site = await siteSharing();
  const description = page.description || site.description;
  const images = [image?.src ? { url: image.src, alt: image.alt || title } : site.image];
  return {
    title: [title, ...within, 'Fadi Al Hazim'].join(' — '),
    description,
    openGraph: { title, description, type: 'article', url: path, siteName: 'Fadi Al Hazim', images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}
