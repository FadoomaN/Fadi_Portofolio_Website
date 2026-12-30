import type { createServiceSupabaseClient } from '@/lib/supabase/service';
import { refuseSpam } from './form-checks';
import { FormError } from './public-form';

type Database = ReturnType<typeof createServiceSupabaseClient>;
export type ContactMessage = { name: string; email: string; subject: string; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REQUIRED_SETTINGS = [
  'TURNSTILE_SECRET_KEY',
  'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'RESEND_API_KEY',
  'CONTACT_RECIPIENT_EMAIL',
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
    hasLength(contact.email, 3, 254) &&
    EMAIL.test(contact.email) &&
    hasLength(contact.subject, 2, 180) &&
    hasLength(contact.message, 10, 5000);
  if (!isComplete) throw new FormError('Check your name, email, subject, and message.', 400);

  refuseSpam(contact.name, contact.subject, contact.message);
  return contact;
}

export function requireContactService() {
  if (REQUIRED_SETTINGS.some((name) => !process.env[name])) {
    throw new FormError('The contact service is not configured yet.', 503);
  }
}

/** Counts this attempt for the visitor, who may only send a few messages an hour. */
export async function reserveMessage(db: Database, visitor: string) {
  const { error } = await db.rpc('reserve_contact_submission', { p_visitor: visitor });
  if (error?.code === 'P0001') throw new FormError('Too many messages. Please try again later.', 429);
  if (error) throw new Error(error.message);
}

/** Stores the message in the admin inbox first, so that it is safe when the email fails. */
export async function deliverMessage(db: Database, contact: ContactMessage) {
  const { data, error } = await db.from('contact_messages').insert(contact).select('id').single();
  if (error || !data) throw new FormError('Your message could not be stored. Please try again.', 503);

  const email = await sendEmail(data.id, contact);
  if (!email.ok) {
    throw new FormError(
      'Your message was saved, but the email notification failed. It is still available in the admin inbox.',
      502,
    );
  }
}

const sendEmail = (id: string, { name, email, subject, message }: ContactMessage) =>
  fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      // Sending the same message again does not reach the owner twice.
      'Idempotency-Key': `contact/${id}`,
    },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM_EMAIL || 'Portfolio Contact <contact@fadialhazim.com>',
      to: [process.env.CONTACT_RECIPIENT_EMAIL],
      reply_to: email,
      subject: `Portfolio contact: ${subject}`,
      text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
    }),
  });
