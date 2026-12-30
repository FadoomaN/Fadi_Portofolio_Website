import { siteContent } from '@/app/site-content';
import { loadPinnedUpdates, loadPublicUpdates, type PublicUpdate } from '@/lib/public-updates';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type Profile = { firstName: string; lastName: string; role: string; kicker: string };

const SHOWN_UPDATES = 6;

export async function loadProfile(): Promise<Profile> {
  const db = await createServerSupabaseClient();
  const { data } = await db.from('site_profile').select('first_name,last_name,role,kicker').eq('id', 1).maybeSingle();
  const own = siteContent.profile;
  return {
    firstName: data?.first_name ?? own.firstName,
    lastName: data?.last_name ?? own.lastName,
    role: data?.role ?? own.role,
    kicker: data?.kicker ?? own.kicker,
  };
}

export type HomeSettings = {
  /** What the owner is busy with, in their own words. Empty when they wrote nothing. */
  now: string;
  sections: { name: string; visible: boolean }[];
};

export async function loadHomeSettings(): Promise<HomeSettings> {
  const db = await createServerSupabaseClient();
  const { data } = await db.from('site_settings').select('value').eq('name', 'home').maybeSingle();
  return { now: data?.value.now ?? '', sections: data?.value.sections ?? [] };
}

/** A section is shown until the owner hides it. */
export const isShown = ({ sections }: HomeSettings, name: 'interests' | 'updates') =>
  !sections.some((section) => section.name === name && !section.visible);

export type HomeUpdates = { pinned: PublicUpdate[]; latest: PublicUpdate[] };

/** The pinned items, and the newest of the others. Null when they cannot be read, so the page still opens. */
export async function loadHomeUpdates(): Promise<HomeUpdates | null> {
  try {
    const pinned = await loadPinnedUpdates();
    const { updates } = await loadPublicUpdates({ limit: SHOWN_UPDATES + pinned.length });
    const isPinned = ({ id }: PublicUpdate) => pinned.some((item) => item.id === id);
    return { pinned, latest: updates.filter((update) => !isPinned(update)).slice(0, SHOWN_UPDATES) };
  } catch {
    return null;
  }
}
