import { isEmailAddress } from '@/lib/email-address';
import { InputError } from '@/lib/input-error';
import type { createServiceSupabaseClient } from '@/lib/supabase/service';
import { conflict, RouteError, type AdminDatabase } from './admin-route';
import { readOptionalText, readUpdatedAt, requireFields } from './form-fields';
import { result } from './query';
import { canSendMail, sendMail } from './send-mail';

type Body = Record<string, unknown>;
type Database = AdminDatabase | ReturnType<typeof createServiceSupabaseClient>;
type Stored = { email: string | null; weeklySummary: boolean; updatedAt: string };

const COLUMNS = 'email,weeklySummary:weekly_summary,updatedAt:updated_at';

const readStored = async (db: Database) =>
  result(await db.from('owner_notifications').select(COLUMNS).eq('id', 1).single()) as Stored;

const addressFor = ({ email }: Pick<Stored, 'email'>) => email || process.env.CONTACT_RECIPIENT_EMAIL || null;

/** Where mail to the owner goes, or null when no address is set. */
export async function ownerAddress(db: Database) {
  try {
    return addressFor(await readStored(db));
  } catch (reason) {
    // A message should reach the owner also when this one setting cannot be read.
    console.error('The address for notifications could not be read', reason);
    return addressFor({ email: null });
  }
}

const present = (stored: Stored) => ({
  ...stored,
  hasDefault: Boolean(process.env.CONTACT_RECIPIENT_EMAIL),
  canSend: canSendMail(),
});

export const loadNotifications = async (db: AdminDatabase) => present(await readStored(db));

export function readNotifications(body: Body) {
  requireFields(body, ['email', 'weeklySummary']);
  const email = readOptionalText(body, 'email', 'The address', 254) ?? null;
  if (email && !isEmailAddress(email)) throw new InputError('Check the address.', 'email');
  const { weeklySummary } = body;
  if (typeof weeklySummary !== 'boolean') {
    throw new InputError('Choose if you want the weekly summary.', 'weeklySummary');
  }
  return { email, weeklySummary };
}

/** Tells the earlier address, so that nobody can quietly send the owner's mail somewhere else. */
async function announceNewAddress(earlier: string, updatedAt: string) {
  await sendMail({
    to: earlier,
    subject: 'Notifications from fadialhazim.com now go to another address',
    text: [
      'The address for notifications was changed in the admin. This is the last mail to this address.',
      'If it was not you, sign in, end all other sessions under Security and choose a new password.',
    ].join('\n\n'),
    key: `address-changed/${updatedAt}`,
  });
}

export async function saveNotifications(db: AdminDatabase, body: Body) {
  const { email, weeklySummary } = readNotifications(body);
  const updatedAt = readUpdatedAt(body);
  const before = await readStored(db);
  const saved = result(
    await db
      .from('owner_notifications')
      .update({ email, weekly_summary: weeklySummary })
      .eq('id', 1)
      .eq('updated_at', updatedAt)
      .select(COLUMNS)
      .maybeSingle(),
  ) as Stored | null;
  if (!saved) throw conflict(present(await readStored(db)));

  const earlier = addressFor(before);
  if (earlier && earlier !== addressFor(saved) && canSendMail()) {
    await announceNewAddress(earlier, saved.updatedAt).catch((reason) =>
      console.error('The earlier address could not be told', reason),
    );
  }
  return present(saved);
}

/** The owner asks for this one, to see that the address works. */
export async function sendTestMail(db: AdminDatabase) {
  const to = addressFor(await readStored(db));
  if (!to) throw new InputError('Save an address first.', 'email');
  if (!canSendMail()) {
    throw new RouteError(503, { error: 'The server has no key for the mail service yet (RESEND_API_KEY).' });
  }
  try {
    await sendMail({
      to,
      subject: 'Test from fadialhazim.com',
      text: 'Notifications from your website arrive here.',
      key: `test/${crypto.randomUUID()}`,
    });
  } catch (reason) {
    console.error('The test mail failed', reason);
    throw new RouteError(502, { error: 'The mail service did not accept the mail. Check the address and try again.' });
  }
  return { ok: true };
}
