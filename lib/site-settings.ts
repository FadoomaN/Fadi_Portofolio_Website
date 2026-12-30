import { cache } from 'react';
import type { Logo } from './logo';
import { namedPages, type SitePage } from './menu';
import { shownTexts, type PageTexts } from './page-texts';
import type { Image } from './server/image-input';
import { createServerSupabaseClient } from './supabase/server';

/** Empty text means that the site keeps its own words. */
export type SiteDetails = {
  title: string;
  description: string;
  image: Image | null;
  /** Left out of settings that were last saved before the logo could be chosen. */
  logo?: Logo | null;
  announcement: { text: string; href: string | null; endsAt: string | null } | null;
};

/** What the owner chose for the home page. A section that is not listed is shown. The pinned items have loadPinnedUpdates. */
export type HomeDetails = {
  now: string;
  image: Image | null;
  sections: { name: string; visible: boolean }[];
};

/** Settings for a public page. Null when they cannot be read, so the page still opens. */
async function loadValue(name: 'site' | 'pages' | 'menu') {
  try {
    const db = await createServerSupabaseClient();
    const { data } = await db.from('site_settings').select('value').eq('name', name).maybeSingle();
    return data?.value ?? null;
  } catch {
    return null;
  }
}

export const loadSiteDetails = cache((): Promise<SiteDetails | null> => loadValue('site'));

export const loadHomeDetails = cache(async (): Promise<HomeDetails> => {
  const db = await createServerSupabaseClient();
  const { data, error } = await db.from('site_settings').select('value').eq('name', 'home').maybeSingle();
  // Without them the page would show sections that the owner has hidden.
  if (error) throw new Error('The settings of the home page could not be read.', { cause: error });
  const { now = '', image = null, sections = [] } = data?.value ?? {};
  return { now, image, sections };
});

/** The announcement, unless the owner gave it an end that has passed. */
export function currentAnnouncement(site: SiteDetails | null, now = Date.now()) {
  const announcement = site?.announcement;
  if (!announcement) return null;
  const { endsAt } = announcement;
  return endsAt && Date.parse(endsAt) <= now ? null : announcement;
}

export const loadPageTexts = cache(async (): Promise<PageTexts> => shownTexts(await loadValue('pages')));

/** Every page, in the order of the menu, also the ones that the menu hides. */
export const loadPages = cache(async (): Promise<SitePage[]> => {
  const { items = [] } = (await loadValue('menu')) ?? {};
  return namedPages(items);
});
