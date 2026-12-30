const RESEND = 'https://api.resend.com/emails';
const TIMEOUT = 10_000;

export type Mail = {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  /** Sending again with the same key within a day does not send a second mail. */
  key: string;
};

export const canSendMail = () => Boolean(process.env.RESEND_API_KEY);

/** What the service answers when a mail with this key was already accepted. */
const ALREADY_SENT = 409;

/** Throws when the mail service does not accept the mail. */
export async function sendMail({ to, subject, text, replyTo, key }: Mail) {
  const response = await fetch(RESEND, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM_EMAIL || 'Portfolio Contact <contact@fadialhazim.com>',
      to: [to],
      reply_to: replyTo,
      // A line break is not allowed in a subject.
      subject: subject.replace(/\s+/g, ' '),
      text,
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok && response.status !== ALREADY_SENT) throw new Error(`The mail service answered ${response.status}`);
}
