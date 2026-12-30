import { siteContent } from '@/app/site-content';
import { loadPinnedUpdates, loadPublicUpdates, type PublicUpdate } from '@/lib/public-updates';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type Profile = { firstName: string; lastName: string; role: string; kicker: string };

const SHOWN_UPDATES = 6;

export async function loadProfile(): Promise<Profile> {
  const db = await createServerSupabaseClient();
  const { data, error } = await db
    .from('site_profile')
    .select('first_name,last_name,role,kicker')
    .eq('id', 1)
    .maybeSingle();
  if (error) throw new Error('The profile could not be read.', { cause: error });
  const own = siteContent.profile;
  return {
    firstName: data?.first_name ?? own.firstName,
    lastName: data?.last_name ?? own.lastName,
    role: data?.role ?? own.role,
    kicker: data?.kicker ?? own.kicker,
  };
}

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
