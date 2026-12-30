import { cache } from 'react';
import { shownTexts, type PageTexts } from './page-texts';
import type { Image } from './server/image-input';
import { createServerSupabaseClient } from './supabase/server';

/** Empty text means that the site keeps its own words. */
export type SiteDetails = {
  title: string;
  description: string;
  image: Image | null;
  announcement: { text: string; href: string | null; endsAt: string | null } | null;
};

/** Settings for a public page. Null when they cannot be read, so the page still opens. */
async function loadValue(name: 'site' | 'pages') {
  try {
    const db = await createServerSupabaseClient();
    const { data } = await db.from('site_settings').select('value').eq('name', name).maybeSingle();
    return data?.value ?? null;
  } catch {
    return null;
  }
}

export const loadSiteDetails = cache((): Promise<SiteDetails | null> => loadValue('site'));

/** The announcement, unless the owner gave it an end that has passed. */
export function currentAnnouncement(site: SiteDetails | null, now = Date.now()) {
  const announcement = site?.announcement;
  if (!announcement) return null;
  const { endsAt } = announcement;
  return endsAt && Date.parse(endsAt) <= now ? null : announcement;
}

export const loadPageTexts = cache(async (): Promise<PageTexts> => shownTexts(await loadValue('pages')));
