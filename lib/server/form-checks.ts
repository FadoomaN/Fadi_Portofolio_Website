import { isSiteHostname } from '@/lib/hosts';
import { FormError } from './public-form';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIMEOUT = 10_000;

/** Reactions and comments stay closed until every key they need is set. */
export const feedbackReady = () =>
  Boolean(
    process.env.TURNSTILE_SECRET_KEY &&
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  );

/** What the page needs to know before it offers reactions and comments. */
export function feedbackSettings() {
  const ready = feedbackReady();
  return {
    checksReady: ready,
    turnstileSiteKey: ready ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY : undefined,
  };
}

/** The forms that Cloudflare checks. The name is part of the check, so that one form cannot use the token of another. */
type CheckedForm = 'comment' | 'reaction' | 'answer' | 'contact' | 'newsletter';

/** Asks Cloudflare whether the token comes from a person, on this host and in this form. */
export async function verifyHuman(token: unknown, hostname: string, form: CheckedForm) {
  if (typeof token !== 'string' || !token || token.length > 2048) {
    throw new FormError('Please complete the anti-bot check.', 400);
  }

  const response = await fetch(SITEVERIFY, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: process.env.TURNSTILE_SECRET_KEY, response: token }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new FormError('The anti-bot check is temporarily unavailable. Please try again.', 503);

  const result = (await response.json()) as { success?: boolean; hostname?: string; action?: string };
  const isForUs = isSiteHostname(hostname) && result.hostname === hostname && result.action === form;
  if (!result.success || !isForUs) throw new FormError('The anti-bot check expired or failed. Please try again.', 400);
}

const MAX_LINKS = 2;
const LINK = /https?:\/\/|www\./gi;
const REPEATED_CHARACTER = /(.)\1{19,}/u;
const CONTROL_CHARACTER = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/;

/** Refuses what a bot would write. Criticism is welcome. */
export function refuseSpam(...texts: string[]) {
  const text = texts.join('\n');
  const links = text.match(LINK)?.length ?? 0;
  if (links > MAX_LINKS || REPEATED_CHARACTER.test(text) || CONTROL_CHARACTER.test(text)) {
    throw new FormError('Please remove repeated text or excessive links.', 422);
  }
}
