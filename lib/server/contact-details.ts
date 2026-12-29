import { InputError } from '@/lib/input-error';
import { readHttpsUrl, readOptionalText, requireFields } from './form-fields';

type Body = Record<string, unknown>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INTERNATIONAL_PHONE = /^\+[1-9]\d{7,14}$/;

function readEmail(body: Body) {
  const email = readOptionalText(body, 'email', 'The email address', 254)?.toLowerCase();
  if (email && !EMAIL.test(email)) throw new InputError('Check the email address.', 'email');
  return email ?? null;
}

function readPhoneNumber(body: Body) {
  const written = readOptionalText(body, 'phoneNumber', 'The phone number', 40);
  if (!written) return null;
  const phoneNumber = written.replace(/[\s()-]/g, '');
  if (!INTERNATIONAL_PHONE.test(phoneNumber)) {
    throw new InputError('Write the phone number with its country code, such as +46.', 'phoneNumber');
  }
  return phoneNumber;
}

function readSwitch(body: Body, name: string) {
  const value = body[name];
  if (typeof value !== 'boolean') throw new InputError('Choose what visitors see.', name);
  return value;
}

/** The contact details that visitors can see, as the database stores them. */
export function readContactDetails(body: Body) {
  requireFields(body, ['email', 'phoneNumber', 'showEmail', 'showPhone', 'githubUrl', 'linkedinUrl', 'cvUrl']);
  return {
    email: readEmail(body),
    phone_number: readPhoneNumber(body),
    show_email: readSwitch(body, 'showEmail'),
    show_phone: readSwitch(body, 'showPhone'),
    github_url: readHttpsUrl(body, 'githubUrl', 'The GitHub link'),
    linkedin_url: readHttpsUrl(body, 'linkedinUrl', 'The LinkedIn link'),
    cv_url: readHttpsUrl(body, 'cvUrl', 'The CV link'),
  };
}
