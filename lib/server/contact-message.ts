import { isEmailAddress } from '@/lib/email-address';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import { refuseSpam } from './form-checks';
import { ownerAddress } from './owner-notifications';
import { FormError } from './public-form';
import { sendMail } from './send-mail';

type Database = ReturnType<typeof createServiceSupabaseClient>;
export type ContactMessage = { name: string; email: string; subject: string; message: string };

const REQUIRED_SETTINGS = [
  'TURNSTILE_SECRET_KEY',
  'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'RESEND_API_KEY',
];

const hasLength = (text: string, min: number, max: number) => text.length >= min && text.length <= max;

export function readContactMessage(form: Record<string, unknown>): ContactMessage {
  const read = (field: string) => {
    const value = form[field];
    return typeof value === 'string' ? value.trim() : '';
  };
  const contact = {
    name: read('name'),
    email: read('email').toLowerCase(),
    subject: read('subject'),
    message: read('message'),
  };

  const isComplete =
    hasLength(contact.name, 2, 100) &&
    isEmailAddress(contact.email) &&
    hasLength(contact.subject, 2, 180) &&
    hasLength(contact.message, 10, 5000);
  if (!isComplete) throw new FormError('Check your name, email, subject, and message.', 400);

  refuseSpam(contact.name, contact.subject, contact.message);
  return contact;
}

const notConfigured = () => new FormError('The contact service is not configured yet.', 503);

/** Finds the address that messages go to. Without one, the form is closed. */
export async function openContactService() {
  if (REQUIRED_SETTINGS.some((name) => !process.env[name])) throw notConfigured();
  const db = createServiceSupabaseClient();
  const owner = await ownerAddress(db);
  if (!owner) throw notConfigured();
  return { db, owner };
}

/** Counts this attempt for the visitor, who may only send a few messages an hour. */
export async function reserveMessage(db: Database, visitor: string) {
  const { error } = await db.rpc('reserve_contact_submission', { p_visitor: visitor });
  if (error?.code === 'P0001') throw new FormError('Too many messages. Please try again later.', 429);
  if (error) throw new Error(error.message);
}

/** Stores the message in the admin inbox first, so that it is safe when the email fails. */
export async function deliverMessage(db: Database, contact: ContactMessage, owner: string) {
  const { data, error } = await db.from('contact_messages').insert(contact).select('id').single();
  if (error || !data) throw new FormError('Your message could not be stored. Please try again.', 503);

  try {
    await notifyOwner(data.id, owner, contact);
  } catch (reason) {
    console.error('A contact message could not be mailed', reason);
    throw new FormError(
      'Your message was saved, but the email notification failed. It is still available in the admin inbox.',
      502,
    );
  }
}

const notifyOwner = (id: string, to: string, { name, email, subject, message }: ContactMessage) =>
  sendMail({
    to,
    replyTo: email,
    subject: `Portfolio contact: ${subject}`,
    text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
    // Sending the same message again does not reach the owner twice.
    key: `contact/${id}`,
  });
