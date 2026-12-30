import { ADMIN_ORIGIN } from '@/lib/hosts';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import type { AdminDatabase } from './admin-route';
import { describeBrowser } from './describe-browser';
import { findPlace } from './find-place';
import { tellEarlierAddress, warnOwner } from './owner-notifications';
import { result } from './query';
import { clientAddress } from './request-limit';
import { runRegularly } from './run-regularly';
import { canSendMail } from './send-mail';

type Database = ReturnType<typeof createServiceSupabaseClient>;
type SignIn = {
  session_id: string;
  signed_in_at: string;
  has_code: boolean;
  address: string | null;
  place: string | null;
  browser: string | null;
};

const COLUMNS = 'session_id,signed_in_at,has_code,address,place,browser';
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** How long a sign-in may wait for its code before the owner hears that somebody knows the password. */
const TIME_FOR_CODE = 10 * MINUTE;
/** Someone who tries again and again must not use up the mails of the day. */
const BETWEEN_WARNINGS = 6 * HOUR;
/** A mail that could not be sent for this long is given up. */
const LATEST = 24 * HOUR;

const ago = (time: number) => new Date(Date.now() - time).toISOString();

const swedishTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'full',
  timeStyle: 'long',
  timeZone: 'Europe/Stockholm',
});

const describe = ({ signed_in_at, address, place, browser }: SignIn) =>
  [
    `Time: ${swedishTime.format(new Date(signed_in_at))}`,
    `IP address: ${address ?? 'Unknown'}`,
    `Place: ${place ?? 'Unknown'}`,
    `Browser: ${describeBrowser(browser)}`,
  ].join('\n');

const ABOUT_THE_PLACE =
  'The place is a guess from the address, and can be wrong by a city or more. IP geolocation by DB-IP (https://db-ip.com).';

export const writeSignInMail = (signIn: SignIn) => ({
  subject: `New sign-in to your admin${signIn.place ? ` from ${signIn.place}` : ''}`,
  text: [
    'Somebody signed in to the admin of fadialhazim.com with your password and a code from your authenticator.',
    describe(signIn),
    'If it was you, there is nothing to do.',
    `If it was not you: open ${ADMIN_ORIGIN}/security, sign out every other device, choose a new password and replace the authenticator.`,
    ABOUT_THE_PLACE,
  ].join('\n\n'),
});

export const writeWarning = (attempts: SignIn[]) => ({
  subject: 'Somebody used your admin password without the code',
  text: [
    'Somebody got past the password of your admin at fadialhazim.com, but did not enter a code from your authenticator. They did not get in.',
    attempts.map(describe).join('\n\n'),
    'If it was you, there is nothing to do.',
    `If it was not you, somebody knows your password or can read your mail. Choose a new password at ${ADMIN_ORIGIN}/security.`,
    ABOUT_THE_PLACE,
  ].join('\n\n'),
});

/** Never throws and never waits for a mail, because signing in must work without this. */
export async function recordSignIn(headers: Headers, sessionId: unknown, hasCode: boolean) {
  try {
    const db = createServiceSupabaseClient();
    result(
      await db.rpc('record_sign_in', {
        p_session: sessionId,
        p_has_code: hasCode,
        p_address: clientAddress({ headers }),
        p_browser: headers.get('user-agent')?.slice(0, 400) ?? null,
      }),
    );
    if (hasCode) await tellOwner(db);
  } catch (reason) {
    console.error('A sign-in could not be reported to the owner', reason);
  }
}

async function addPlace(signIn: SignIn): Promise<SignIn> {
  const place = await findPlace(signIn.address).catch((reason) => {
    console.error('The place of an address could not be looked up', reason);
    return null;
  });
  return { ...signIn, place };
}

const markAsTold = async (db: Database, { session_id, has_code, place }: SignIn) =>
  result(
    await db
      .from('admin_sign_ins')
      .update({ place, mailed_at: new Date().toISOString() })
      .eq('session_id', session_id)
      // The code may have been entered while the warning was on its way. That needs its own mail.
      .eq('has_code', has_code),
  );

async function readUntold(db: Database, hasCode: boolean) {
  const untold = await db
    .from('admin_sign_ins')
    .select(COLUMNS)
    .is('mailed_at', null)
    .eq('has_code', hasCode)
    .gt('signed_in_at', ago(LATEST))
    .order('signed_in_at')
    .limit(10);
  return (result(untold) ?? []) as SignIn[];
}

async function warnedRecently(db: Database) {
  const warnings = await db
    .from('admin_sign_ins')
    .select('session_id')
    .eq('has_code', false)
    .gt('mailed_at', ago(BETWEEN_WARNINGS))
    .limit(1);
  return Boolean(result(warnings)?.length);
}

async function tellSignIns(db: Database) {
  for (const untold of await readUntold(db, true)) {
    const signIn = await addPlace(untold);
    await warnOwner(db, { ...writeSignInMail(signIn), key: `sign-in/${signIn.session_id}` });
    await markAsTold(db, signIn);
  }
}

async function tellAttempts(db: Database) {
  const withoutCode = await readUntold(db, false);
  const attempts = withoutCode.filter(({ signed_in_at }) => Date.parse(signed_in_at) < Date.now() - TIME_FOR_CODE);
  if (!attempts.length || (await warnedRecently(db))) return;
  const placed: SignIn[] = [];
  for (const attempt of attempts) placed.push(await addPlace(attempt));
  await warnOwner(db, { ...writeWarning(placed), key: `password-only/${placed[0].session_id}` });
  for (const attempt of placed) await markAsTold(db, attempt);
}

async function sendUntold(db: Database) {
  if (!canSendMail()) return;
  await tellSignIns(db);
  await tellAttempts(db);
  // Last, because the mails above also go to the earlier address until then.
  await tellEarlierAddress(db);
}

let lastRound: Promise<void> = Promise.resolve();

/** One round after the other, because two at the same time would find the same sign-ins. */
function tellOwner(db: Database) {
  const round = lastRound.then(() => sendUntold(db));
  // A round that failed must not stop the next one.
  lastRound = round.catch(() => {});
  return round;
}

/** Sends every warning that is waiting: sign-ins, passwords without a code and a changed address. */
export async function reportSignIns() {
  const db = createServiceSupabaseClient();
  result(await db.rpc('find_sign_ins'));
  await tellOwner(db);
}

export const watchSignIns = () => runRegularly('Reporting sign-ins', 5 * MINUTE, reportSignIns);

/** The latest sign-ins, for the Security page. */
export async function listSignIns(db: AdminDatabase) {
  const latest = await db.from('admin_sign_ins').select(COLUMNS).order('signed_in_at', { ascending: false }).limit(20);
  const signIns = ((result(latest) ?? []) as SignIn[]).map((signIn) => ({
    id: signIn.session_id,
    at: signIn.signed_in_at,
    hasCode: signIn.has_code,
    address: signIn.address,
    place: signIn.place,
    browser: describeBrowser(signIn.browser),
  }));
  return { signIns };
}
