import { randomUUID } from 'node:crypto';
import { serviceClient } from './owner';

/** Cloudflare cannot be asked in a test, so this stores what passing its check for people would. */
export async function rememberAsHuman(visitor: string) {
  const { error } = await serviceClient().rpc('remember_checked_visitor', { p_visitor: visitor });
  if (error) throw error;
}

/** The cookie of a visitor who has passed the check already. */
export async function checkedVisitorCookie(url: string) {
  const visitor = randomUUID();
  await rememberAsHuman(visitor);
  return { name: 'portfolio-visitor', value: visitor, url };
}
