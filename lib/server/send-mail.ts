/** Only the browser tests set another address, so that they never reach the real service. */
const mailService = () => process.env.MAIL_SERVICE_URL || 'https://api.resend.com/emails';
const TIMEOUT = 10_000;

export type Mail = {
  to: string;
  subject: string;
  text: string;
  /** The name that readers see as the sender. */
  fromName?: string;
  html?: string;
  replyTo?: string;
  headers?: Record<string, string>;
  /** Sending again with the same key within a day does not send a second mail. */
  key: string;
};

export const canSendMail = () => Boolean(process.env.RESEND_API_KEY);

/** What the service answers when a mail with this key was already accepted. */
const ALREADY_SENT = 409;

/** The address is always the one that the mail service knows. Only the name can differ. */
function sender(name?: string) {
  const known = process.env.CONTACT_FROM_EMAIL || 'Portfolio Contact <contact@fadialhazim.com>';
  if (!name) return known;
  const address = /<(.+)>/.exec(known)?.[1] ?? known;
  return `${name} <${address}>`;
}

/** The mail service says that the address of the reader is wrong. Other mails can still be sent. */
export class RefusedMailError extends Error {}
const INVALID = [400, 422];

/** The service names the field that is wrong. A wrong key or sender also gives 400, and is not the reader's fault. */
async function isAboutTheReader(response: Response) {
  if (!INVALID.includes(response.status)) return false;
  const answer = await response.text();
  return answer.includes('`to`');
}

/** Throws when the mail service does not accept the mail. */
export async function sendMail({ to, fromName, subject, text, html, replyTo, headers, key }: Mail) {
  const response = await fetch(mailService(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify({
      from: sender(fromName),
      to: [to],
      reply_to: replyTo,
      // A line break is not allowed in a subject.
      subject: subject.replace(/\s+/g, ' '),
      text,
      html,
      headers,
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (await isAboutTheReader(response)) throw new RefusedMailError('The address of the reader was refused');
  if (!response.ok && response.status !== ALREADY_SENT) throw new Error(`The mail service answered ${response.status}`);
}
