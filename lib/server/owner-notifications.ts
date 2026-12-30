import { isEmailAddress } from '@/lib/email-address';
import { ADMIN_ORIGIN } from '@/lib/hosts';
import { InputError } from '@/lib/input-error';
import type { createServiceSupabaseClient } from '@/lib/supabase/service';
import { conflict, RouteError, type AdminDatabase } from './admin-route';
import { readOptionalText, readUpdatedAt, requireFields } from './form-fields';
import { result } from './query';
import { canSendMail, RefusedMailError, sendMail, type Mail } from './send-mail';

type Body = Record<string, unknown>;
type ServiceDatabase = ReturnType<typeof createServiceSupabaseClient>;
type Database = AdminDatabase | ServiceDatabase;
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

/** A change of address that has not been told yet, with the address before it. */
async function untoldChange(db: ServiceDatabase) {
  const { earlier_email, tell_earlier } = result(
    await db.from('owner_notifications').select('earlier_email,tell_earlier').eq('id', 1).single(),
  )!;
  return tell_earlier ? { earlier: addressFor({ email: earlier_email }) } : null;
}

/** An address that the mail service refuses must not hold back the mail to the other one, or every later mail. */
async function sendUnlessRefused(mail: Mail) {
  try {
    await sendMail(mail);
  } catch (reason) {
    if (!(reason instanceof RefusedMailError)) throw reason;
    console.error('An address of the owner was refused', reason);
  }
}

/**
 * For mail about the safety of the account. After a change of address it also goes to the earlier one,
 * so that nobody can keep such a mail from the owner by changing the address first.
 */
export async function warnOwner(db: ServiceDatabase, mail: Omit<Mail, 'to'>) {
  const earlier = (await untoldChange(db))?.earlier;
  if (earlier) await sendUnlessRefused({ ...mail, to: earlier, key: `${mail.key}/earlier` });
  const current = await ownerAddress(db);
  if (current && current !== earlier) await sendUnlessRefused({ ...mail, to: current });
}

const sendAddressChange = (to: string) =>
  sendUnlessRefused({
    to,
    subject: 'The address for notifications from fadialhazim.com was changed',
    text: [
      'The address for notifications was changed in the admin. New notifications go to the new address.',
      `If it was not you, open ${ADMIN_ORIGIN}/security, sign out every other device and choose a new password. Then check the address under Notifications.`,
    ].join('\n\n'),
    key: `address-changed/${crypto.randomUUID()}`,
  });

/** Tells the earlier address that it gets no more mail. */
export async function tellEarlierAddress(db: ServiceDatabase) {
  const change = await untoldChange(db);
  if (!change) return;
  // The first address of all has no earlier one.
  if (change.earlier) await sendAddressChange(change.earlier);
  result(await db.from('owner_notifications').update({ tell_earlier: false, earlier_email: null }).eq('id', 1));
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

export async function saveNotifications(db: AdminDatabase, body: Body) {
  const { email, weeklySummary } = readNotifications(body);
  const updatedAt = readUpdatedAt(body);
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
