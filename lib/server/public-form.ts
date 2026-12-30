import { NextResponse, type NextRequest } from 'next/server';
import { sameOrigin } from '@/lib/admin-auth';
import { readJsonObject, TooLongError } from '@/lib/http';
import { isUuid } from '@/lib/uuid';

const ONE_YEAR = 60 * 60 * 24 * 365;

/** The cookies of the website. Each is set only when the visitor sends something. */
export const FEEDBACK_COOKIE = 'portfolio-visitor';
export const CONTACT_COOKIE = 'portfolio-contact-visitor';

/** A form that cannot be accepted. The visitor reads the message, and the page acts on the code. */
export class FormError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

export const privateJson = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

/** Reads a form that a visitor sent from this website. */
export async function readPublicForm(request: NextRequest) {
  if (!sameOrigin(request)) throw new FormError('Please use the form on this website.', 403);

  const form = await readJsonObject(request).catch((reason) => {
    if (reason instanceof TooLongError) throw new FormError(reason.message, 413);
    throw new FormError('The form could not be read. Please try again.', 400);
  });
  // Visitors never see this field, so only a bot fills it in.
  if (form.website) throw new FormError('The form could not be submitted.', 400);
  return form;
}

/** Turns whatever went wrong into an answer. Only a FormError explains itself to the visitor. */
export function failedForm(reason: unknown, message: string) {
  if (reason instanceof FormError) return privateJson({ error: reason.message, code: reason.code }, reason.status);
  console.error('A public form failed', reason);
  return privateJson({ error: message }, 503);
}

/** The code that tells this browser apart, or a new one. */
export function readVisitor(request: NextRequest, cookie: string) {
  const known = request.cookies.get(cookie)?.value;
  return isUuid(known) ? known : crypto.randomUUID();
}

export function rememberVisitor(request: NextRequest, response: NextResponse, cookie: string, visitor: string) {
  response.cookies.set(cookie, visitor, {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: ONE_YEAR,
  });
  return response;
}

export function forgetVisitor(response: NextResponse) {
  response.cookies.delete(FEEDBACK_COOKIE);
  response.cookies.delete(CONTACT_COOKIE);
  return response;
}
