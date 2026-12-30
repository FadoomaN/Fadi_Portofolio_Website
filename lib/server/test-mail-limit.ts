import { RouteError } from './admin-route';
import { withinLimit } from './request-limit';

/** All tests together. They share the mails of the day with messages and warnings. */
const LIMIT = { action: 'test_mail', limit: 10, seconds: 24 * 60 * 60 };

export async function countTestMail(request: Request) {
  if (await withinLimit(request, LIMIT)) return;
  throw new RouteError(429, { error: 'You have sent ten test mails today. Try again tomorrow.' });
}
