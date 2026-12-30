import { cache } from 'react';
import { normalizeFooterLinks, type FooterLink } from './footer';
import { createServerSupabaseClient } from './supabase/server';

/** The links that the owner shows in the footer. Empty when they cannot be read, so the page still opens. */
export const loadFooterLinks = cache(async (): Promise<FooterLink[]> => {
  try {
    const db = await createServerSupabaseClient();
    const { data } = await db.from('site_footer_settings').select('links').eq('id', 1).maybeSingle();
    return normalizeFooterLinks(data?.links).filter(({ enabled }) => enabled);
  } catch {
    return [];
  }
});
