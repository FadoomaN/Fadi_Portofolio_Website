import type { NextRequest } from 'next/server';
import { comment, react, readFeedbackPage } from '@/lib/server/feedback';
import { feedbackSettings } from '@/lib/server/form-checks';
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

/** The last comment that the reader already sees, when there are more to show. */
function readCursor(params: URLSearchParams) {
  const before = params.get('before');
  const beforeId = params.get('beforeId');
  if (before === null) return { p_before: null, p_before_id: null };
  if (Number.isNaN(Date.parse(before)) || !isUuid(beforeId)) throw new FormError('Invalid comment cursor.', 400);
  return { p_before: before, p_before_id: beforeId };
}

/** The reactions and comments on a page: `on` is project, thread or story, and `id` is which one. */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const page = readFeedbackPage(searchParams.get('on'), searchParams.get('id'));
    const cursor = readCursor(searchParams);
    const visitor = request.cookies.get(FEEDBACK_COOKIE)?.value;

    const db = await createServerSupabaseClient();
    const { data, error } = await db.rpc('page_feedback', {
      p_kind: page.kind,
      p_id: page.id,
      p_visitor: isUuid(visitor) ? visitor : null,
      ...cursor,
    });
    if (error?.code === 'P0002') throw new FormError('This page was not found.', 404);
    if (error) throw new Error(error.message);
    return privateJson({ ...data, ...feedbackSettings() });
  } catch (reason) {
    return failedForm(reason, UNAVAILABLE);
  }
}

/** Stores a reaction or a comment. */
export async function POST(request: NextRequest) {
  try {
    const form = await readPublicForm(request);
    const page = readFeedbackPage(form.on, form.id);
    const { action } = form;
    if (action !== 'reaction' && action !== 'comment') throw new FormError('Invalid feedback.', 400);

    const { run, failure } = ACTIONS[action];
    const visitor = readVisitor(request, FEEDBACK_COOKIE);
    const response = await run(request, visitor, page, form).then(
      (feedback) =>
        rememberVisitor(request, privateJson({ ...feedback, ...feedbackSettings() }), FEEDBACK_COOKIE, visitor),
      (reason) => failedForm(reason, failure),
    );
    return response;
  } catch (reason) {
    return failedForm(reason, UNAVAILABLE);
  }
}
