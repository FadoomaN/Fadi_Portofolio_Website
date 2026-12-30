import type { NextRequest } from 'next/server';
import { requestHostname } from '@/lib/hosts';
import type { createServiceSupabaseClient } from '@/lib/supabase/service';
import { feedbackReady, verifyHuman } from './form-checks';
import { FormError } from './public-form';
import { result } from './query';
import { withinLimit, type RequestLimit } from './request-limit';

type Database = ReturnType<typeof createServiceSupabaseClient>;

/** Someone who deletes the cookie counts as a new visitor and could answer again. This ends that. */
const NEW_VISITORS: RequestLimit = { action: 'new_visitor', limit: 30, seconds: 24 * 60 * 60 };

export const TOO_MUCH = new FormError('Please wait before sending more feedback.', 429);
/** The page shows the check and sends the same request again with its token. */
export const CHECK_FIRST = new FormError('Please confirm that you are human.', 403, 'check_needed');

export async function requireWithinLimit(request: NextRequest, limit: RequestLimit) {
  if (!(await withinLimit(request, limit))) throw TOO_MUCH;
}

/** Without the keys nobody can be checked, so nothing is accepted. */
export function requireFeedbackReady() {
  if (!feedbackReady()) throw new FormError('Feedback is temporarily unavailable. Please try again later.', 503);
}

/** Checks the token of a visitor who sends one, and remembers for a day that a person uses this browser. */
export async function checkVisitor(
  db: Database,
  request: NextRequest,
  visitor: string,
  { token, form }: { token: unknown; form: 'reaction' | 'answer' },
) {
  if (!token) return;
  await verifyHuman(token, requestHostname(request), form);
  await requireWithinLimit(request, NEW_VISITORS);
  result(await db.rpc('remember_checked_visitor', { p_visitor: visitor }));
}
