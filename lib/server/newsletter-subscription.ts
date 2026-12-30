import { isEmailAddress } from '@/lib/email-address';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import { isUuid } from '@/lib/uuid';
import { writeConfirmation } from './newsletter-mail';
import { FormError } from './public-form';
import { result } from './query';
import { canSendMail, sendMail } from './send-mail';

type Database = ReturnType<typeof createServiceSupabaseClient>;

/** Confirmations share the mails of the day with everything else. */
const CONFIRMATIONS_A_DAY = 15;

const EXPIRED = 'This link no longer works. Subscribe again to get a new one.';

/** The form is shown only when it can work. */
export const newsletterReady = () =>
  Boolean(
    canSendMail() &&
    process.env.TURNSTILE_SECRET_KEY &&
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  );

export function readSubscriber({ email }: Record<string, unknown>) {
  const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!isEmailAddress(address)) throw new FormError('Check your email address.', 400);
  return address;
}

/** Returns the token for the confirmation mail, or null when this person needs none. */
export async function requestSubscription(db: Database, email: string) {
  const { data, error } = await db.rpc('request_subscription', {
    p_email: email,
    p_daily_limit: CONFIRMATIONS_A_DAY,
  });
  if (error?.code === 'P0001') throw new FormError('Too many people subscribed today. Please try tomorrow.', 429);
  if (error) throw new Error(error.message);
  return data as string | null;
}

export const sendConfirmation = (email: string, token: string) =>
  sendMail({ to: email, ...writeConfirmation(token), key: `confirm/${crypto.randomUUID()}` });

function requireToken(token: unknown) {
  if (!isUuid(token)) throw new FormError(EXPIRED, 404);
  return token;
}

export async function confirmSubscription(db: Database, token: unknown) {
  const readers = db.from('newsletter_subscribers');
  const known = result(await readers.select('id,confirmed_at').eq('token', requireToken(token)).maybeSingle());
  if (!known) throw new FormError(EXPIRED, 404);
  // Opening the link twice keeps the day of the first time.
  if (known.confirmed_at) return;
  result(await readers.update({ confirmed_at: new Date().toISOString() }).eq('id', known.id));
}

/** Deletes everything about the person. Someone who has left already gets the same answer. */
export async function endSubscription(db: Database, token: unknown) {
  result(await db.from('newsletter_subscribers').delete().eq('token', requireToken(token)));
}
