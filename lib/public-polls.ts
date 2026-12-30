import { cookies } from 'next/headers';
import type { Poll } from './polls';
import { feedbackSettings } from './server/form-checks';
import { FEEDBACK_COOKIE } from './server/public-form';
import { createServerSupabaseClient } from './supabase/server';
import { isUuid } from './uuid';

type Stored = Omit<Poll, 'checksReady' | 'turnstileSiteKey'>;

async function readVisitor() {
  const visitor = (await cookies()).get(FEEDBACK_COOKIE)?.value;
  return isUuid(visitor) ? visitor : null;
}

const present = (poll: Stored): Poll => ({ ...poll, ...feedbackSettings() });

/** A poll in an article. Null when it is not published, or cannot be read right now: the article goes on without it. */
export async function getPoll(id: string): Promise<Poll | null> {
  if (!isUuid(id)) return null;
  const db = await createServerSupabaseClient();
  const { data, error } = await db.rpc('read_poll', { p_id: id, p_visitor: await readVisitor() });
  return error ? null : present(data);
}

/** The polls on Home, or on the page of a project or Journey thread. A failure leaves the page without them. */
export async function getPollsOn(place: 'home' | { thread: string }): Promise<Poll[]> {
  const db = await createServerSupabaseClient();
  const { data, error } = await db.rpc('placed_polls', {
    p_thread: place === 'home' ? null : place.thread,
    p_visitor: await readVisitor(),
  });
  return error ? [] : (data as Stored[]).map(present);
}
