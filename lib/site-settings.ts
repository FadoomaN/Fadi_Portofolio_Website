import { cache } from 'react';
import type { Image } from './server/image-input';
import { createServerSupabaseClient } from './supabase/server';

/** Empty text means that the site keeps its own words. */
export type SiteDetails = {
  title: string;
  description: string;
  image: Image | null;
  announcement: { text: string; href: string | null; endsAt: string | null } | null;
};

/** The site details for a public page. Null when they cannot be read, so the page still opens. */
export const loadSiteDetails = cache(async (): Promise<SiteDetails | null> => {
  try {
    const db = await createServerSupabaseClient();
    const { data } = await db.from('site_settings').select('value').eq('name', 'site').maybeSingle();
    return data?.value ?? null;
  } catch {
    return null;
  }
});
