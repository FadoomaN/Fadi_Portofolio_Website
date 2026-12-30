import { InputError } from '@/lib/input-error';
import { isUuid } from '@/lib/uuid';
import { conflict, RouteError, type AdminDatabase } from './admin-route';
import { readText, readUpdatedAt, requireFields } from './form-fields';
import { writeLetter } from './newsletter-mail';
import { LETTERS_A_DAY } from './newsletter-sending';
import { ownerAddress } from './owner-notifications';
import { deleteOwnRow, loadOwnRow, saveOwnRow } from './own-rows';
import { allRows, result } from './query';
import { canSendMail, sendMail } from './send-mail';

type Body = Record<string, unknown>;
export type Letter = {
  id: string;
  isNews: boolean;
  subject: string;
  body: string;
  status: 'draft' | 'sending' | 'sent';
  recipients: number;
  sent: number;
  refused: number;
  startedAt: string | null;
  updatedAt: string;
};
type Settings = { frequency: 'off' | 'daily' | 'weekly'; updatedAt: string };
type Subscriber = { id: string; email: string; createdAt: string; confirmedAt: string | null };

const LETTERS = {
  table: 'newsletters',
  columns: 'id,isNews:is_news,subject,body,status,recipients,sent,refused,startedAt:started_at,updatedAt:updated_at',
  gone: 'This letter no longer exists.',
};
const SETTINGS = 'frequency,updatedAt:updated_at';
const FREQUENCIES = ['off', 'daily', 'weekly'];
const LATEST = 50;
/** Belongs to nobody, so the link to leave in a test does nothing. */
const NO_TOKEN = '00000000-0000-4000-8000-000000000000';

const readSettings = async (db: AdminDatabase) =>
  result(await db.from('newsletter_settings').select(SETTINGS).eq('id', 1).single()) as Settings;

const listSubscribers = (db: AdminDatabase) =>
  allRows<Subscriber>((first, last) =>
    db
      .from('newsletter_subscribers')
      .select('id,email,createdAt:created_at,confirmedAt:confirmed_at')
      .order('created_at', { ascending: false })
      .order('id')
      .range(first, last),
  );

export async function loadNewsletter(db: AdminDatabase) {
  const [settings, letters, subscribers] = await Promise.all([
    readSettings(db),
    db
      .from('newsletters')
      .select<string, Letter>(LETTERS.columns)
      .order('created_at', { ascending: false })
      .limit(LATEST)
      .then(result),
    listSubscribers(db),
  ]);
  return { settings, letters: letters ?? [], subscribers, lettersADay: LETTERS_A_DAY, canSend: canSendMail() };
}

export async function saveNewsletterSettings(db: AdminDatabase, body: Body) {
  requireFields(body, ['frequency']);
  const { frequency } = body;
  if (typeof frequency !== 'string' || !FREQUENCIES.includes(frequency)) {
    throw new InputError('Choose how often news goes out.', 'frequency');
  }
  const saved = result(
    await db
      .from('newsletter_settings')
      .update({ frequency })
      .eq('id', 1)
      .eq('updated_at', readUpdatedAt(body))
      .select(SETTINGS)
      .maybeSingle(),
  ) as Settings | null;
  if (!saved) throw conflict(await readSettings(db));
  return saved;
}

export function saveLetter(db: AdminDatabase, id: string, form: Body) {
  const subject = readText(form, 'subject', 'The subject', 150);
  const body = readText(form, 'body', 'The letter', 20_000);
  if (!subject) throw new InputError('Write a subject.', 'subject');
  if (!body) throw new InputError('Write the letter.', 'body');
  return saveOwnRow<Letter>(db, LETTERS, id, { subject, body }, form);
}

export async function deleteLetter(db: AdminDatabase, id: string) {
  await deleteOwnRow(db, LETTERS, id);
  // The database keeps what has been sent.
  const kept = result(await db.from('newsletters').select('id').eq('id', id).maybeSingle());
  if (kept) throw new RouteError(409, { error: 'A letter that was sent cannot be deleted.', code: 'in_history' });
}

function requireMail() {
  if (!canSendMail()) {
    throw new RouteError(503, { error: 'The server has no key for the mail service yet (RESEND_API_KEY).' });
  }
}

/** Sends the draft to the owner only. */
export async function testLetter(db: AdminDatabase, id: string) {
  requireMail();
  const { subject, body } = await loadOwnRow<Letter>(db, LETTERS, id);
  const to = await ownerAddress(db);
  if (!to) throw new RouteError(400, { error: 'Save an address for notifications first.', code: 'invalid' });
  try {
    await sendMail({
      to,
      ...writeLetter({ subject: `Test: ${subject}`, body, token: NO_TOKEN }),
      key: `newsletter-test/${crypto.randomUUID()}`,
    });
  } catch (reason) {
    console.error('The test of a letter failed', reason);
    throw new RouteError(502, { error: 'The mail service did not accept the mail. Try again.' });
  }
  return { ok: true };
}

/** Gives the letter to everyone who subscribes now. The first mails leave within five minutes. */
export async function sendLetter(db: AdminDatabase, id: string, form: Body) {
  requireMail();
  const updatedAt = readUpdatedAt(form);
  await loadOwnRow<Letter>(db, LETTERS, id);
  const { count, error } = await db
    .from('newsletter_subscribers')
    .select('id', { count: 'exact', head: true })
    .not('confirmed_at', 'is', null);
  if (error) throw new Error(error.message);
  if (!count) throw new RouteError(400, { error: 'Nobody subscribes yet.', code: 'invalid' });

  const isStarted = result(await db.rpc('send_newsletter', { p_id: id, p_updated_at: updatedAt }));
  const letter = await loadOwnRow<Letter>(db, LETTERS, id);
  if (!isStarted) throw conflict(letter);
  return letter;
}

export async function removeSubscriber(db: AdminDatabase, id: string) {
  if (!isUuid(id)) throw new RouteError(404, { error: 'This subscriber no longer exists.', code: 'not_found' });
  result(await db.from('newsletter_subscribers').delete().eq('id', id));
  return { ok: true };
}
