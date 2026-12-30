import type { NextRequest } from 'next/server';
import { comment, react } from '@/lib/server/feedback';
import { commentSettings } from '@/lib/server/form-checks';
import { isUuid } from '@/lib/uuid';
import {
  failedForm,
  FEEDBACK_COOKIE,
  FormError,
  privateJson,
  readPublicForm,
  readVisitor,
  rememberVisitor,
} from '@/lib/server/public-form';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const ACTIONS = {
  reaction: { run: react, failure: 'Your reaction was not saved. Please try again.' },
  comment: { run: comment, failure: 'Your comment was not published. Please try again.' },
};
const UNAVAILABLE = 'Feedback is temporarily unavailable. Please try again.';

/** The reactions and comments of an entry. `before` and `beforeId` name the last comment already shown. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const entry = searchParams.get('entry');
  const before = searchParams.get('before');
  const beforeId = searchParams.get('beforeId');
  const isNextPage = before !== null;
  if (!isUuid(entry) || (isNextPage && (Number.isNaN(Date.parse(before)) || !isUuid(beforeId)))) {
    return privateJson({ error: 'Invalid entry or comment cursor.' }, 400);
  }

  const visitor = request.cookies.get(FEEDBACK_COOKIE)?.value;
  const db = await createServerSupabaseClient();
  const { data, error } = await db.rpc('get_entry_feedback', {
    p_entry: entry,
    p_visitor: isUuid(visitor) ? visitor : null,
    p_before: before,
    p_before_id: beforeId,
  });
  if (error?.code === 'P0002') return privateJson({ error: 'Entry not found.' }, 404);
  if (error) return privateJson({ error: 'Feedback is temporarily unavailable.' }, 503);
  return privateJson({ ...data, ...commentSettings() });
}

/** Stores a reaction or a comment. */
export async function POST(request: NextRequest) {
  try {
    const form = await readPublicForm(request);
    const { entry, action } = form;
    if (!isUuid(entry) || (action !== 'reaction' && action !== 'comment'))
      throw new FormError('Invalid feedback.', 400);

    const { run, failure } = ACTIONS[action];
    const visitor = readVisitor(request, FEEDBACK_COOKIE);
    const response = await run(request, visitor, entry, form).then(
      (feedback) => privateJson({ ...feedback, ...commentSettings() }),
      (reason) => failedForm(reason, failure),
    );
    return rememberVisitor(request, response, FEEDBACK_COOKIE, visitor);
  } catch (reason) {
    return failedForm(reason, UNAVAILABLE);
  }
}
