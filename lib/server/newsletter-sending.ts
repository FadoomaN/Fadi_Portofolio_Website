import { readPublicUpdates } from '@/lib/public-updates';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import { createVisitorSupabaseClient } from '@/lib/supabase/visitor';
import { writeLetter, writeNews } from './newsletter-mail';
import { result } from './query';
import { runRegularly } from './run-regularly';
import { canSendMail, RefusedMailError, sendMail } from './send-mail';

type Database = ReturnType<typeof createServiceSupabaseClient>;
type Delivery = {
  newsletter_id: string;
  subscriber_id: string;
  email: string;
  token: string;
  subject: string;
  body: string;
};

const FIVE_MINUTES = 5 * 60_000;
const MOST_UPDATES = 50;
/** The free plan of the mail service allows 100 a day. The rest is for messages, sign-ins and confirmations. */
export const LETTERS_A_DAY = 70;

/** Writes a letter about what became public since the last one, when the time has come. */
async function prepareNews(db: Database) {
  const due = result(await db.rpc('news_due')) as { since: string; until: string } | null;
  if (!due) return;
  const since = Date.parse(due.since);
  const until = Date.parse(due.until);
  // Read with the rights of a visitor, so that a draft can never be mailed.
  const { updates } = await readPublicUpdates(createVisitorSupabaseClient(), { limit: MOST_UPDATES });
  const isNew = ({ happenedAt }: { happenedAt: string }) =>
    Date.parse(happenedAt) > since && Date.parse(happenedAt) <= until;
  const news = writeNews(updates.filter(isNew));
  result(
    await db.rpc('send_news', {
      p_until: due.until,
      p_subject: news?.subject ?? null,
      p_body: news?.body ?? null,
    }),
  );
}

/** Returns whether the mail service refused this one mail. Any other problem stops the run, and the next one goes on. */
async function isRefused({ newsletter_id, subscriber_id, email, ...letter }: Delivery) {
  try {
    await sendMail({ to: email, ...writeLetter(letter), key: `newsletter/${newsletter_id}/${subscriber_id}` });
    return false;
  } catch (reason) {
    if (reason instanceof RefusedMailError) return true;
    throw reason;
  }
}

/** One after the other, which also stays below the number of mails that the service takes per second. */
async function deliver(db: Database) {
  const deliveries = result(await db.rpc('next_deliveries', { p_daily_limit: LETTERS_A_DAY })) as Delivery[];
  for (const delivery of deliveries) {
    const refused = await isRefused(delivery);
    result(
      await db.rpc('finish_delivery', {
        p_newsletter: delivery.newsletter_id,
        p_subscriber: delivery.subscriber_id,
        p_refused: refused,
      }),
    );
  }
  result(await db.rpc('finish_newsletters'));
}

export async function sendNewsletters() {
  const db = createServiceSupabaseClient();
  result(await db.rpc('forget_unconfirmed'));
  if (!canSendMail()) return;
  await prepareNews(db);
  await deliver(db);
}

export const sendNewslettersRegularly = () => runRegularly('Sending the newsletter', FIVE_MINUTES, sendNewsletters);
