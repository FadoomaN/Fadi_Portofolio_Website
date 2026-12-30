import { safeReference } from '@/lib/content';
import { InputError } from '@/lib/input-error';
import { isUuid } from '@/lib/uuid';

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type Body = Record<string, unknown>;

/** Reads trimmed text. Returns undefined when the field was not sent. */
export function readText(body: Body, key: string, label: string, max: number) {
  const value = body[key];
  if (value === undefined) return undefined;
  if (value !== null && typeof value !== 'string') throw new InputError(`${label} is invalid.`, key);
  const text = (value ?? '').trim();
  if (text.length > max) throw new InputError(`${label} can be up to ${max.toLocaleString('en')} characters.`, key);
  return text;
}

/** Like readText, but an emptied field is stored as null. */
export function readOptionalText(body: Body, key: string, label: string, max: number) {
  const text = readText(body, key, label, max);
  return text === undefined ? undefined : text || null;
}

export function readDate(body: Body, key: string, label: string) {
  const text = readOptionalText(body, key, label, 10);
  if (!text) return text;
  const date = new Date(`${text}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
    throw new InputError(`${label} must be a valid date.`, key);
  }
  return text;
}

/** A form that saves everything at once must name every field, so an incomplete one never clears what is stored. */
export function requireFields(body: Body, names: readonly string[]) {
  const missing = names.find((name) => body[name] === undefined);
  if (missing) throw new InputError('The form is incomplete. Reload the page.', missing);
}

/** The rows of a list that the owner marked. */
export function readIds({ ids }: Body, what: string) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(isUuid))
    throw new InputError(`Choose up to 100 ${what}.`);
  return ids as string[];
}

/** The moment a form was loaded, as the server sent it. It is compared as it is, so nothing is converted. */
export function readUpdatedAt(body: Body) {
  const { updatedAt } = body;
  if (typeof updatedAt !== 'string' || Number.isNaN(Date.parse(updatedAt)))
    throw new InputError('The version is missing. Reload the page.');
  return updatedAt;
}

export function readInteger(body: Body, key: string, label: string, min: number, max: number) {
  const value = body[key];
  if (value === undefined) return undefined;
  const number = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isInteger(number) || number < min || number > max) {
    throw new InputError(`${label} must be a whole number between ${min} and ${max}.`, key);
  }
  return number;
}

export function readHttpsUrl(body: Body, key: string, label: string) {
  const text = readOptionalText(body, key, label, 2000);
  if (text && (!text.startsWith('https://') || !safeReference(text))) {
    throw new InputError(`${label} must be a full https:// address.`, key);
  }
  return text;
}
