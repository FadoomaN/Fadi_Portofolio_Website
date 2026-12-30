import type { NextRequest } from 'next/server';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import { isUuid } from '@/lib/uuid';
import { refuseSpam } from './form-checks';
import { FormError } from './public-form';
import { result } from './query';
import type { RequestLimit } from './request-limit';
import { CHECK_FIRST, checkVisitor, requireFeedbackReady, requireWithinLimit } from './visitor-check';

type Form = Record<string, unknown>;

// Several visitors can share one address, so this allows more than one browser may send.
const ANSWERS: RequestLimit = { action: 'poll_answer', limit: 60, seconds: 10 * 60 };
const MAX_NAME = 60;
const MAX_BODY = 1000;

export const POLL_NOT_FOUND = new FormError('This poll was not found.', 404);

/** A vote names a choice. The answer to an open question is a text, with a name if the visitor wants. */
function readAnswer({ choice, name, body }: Form) {
  if (choice !== undefined) {
    if (!isUuid(choice)) throw new FormError('Choose one of the answers.', 400);
    return { choice, name: null, body: null };
  }
  const author = typeof name === 'string' ? name.trim() : '';
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text || text.length > MAX_BODY) throw new FormError('Write an answer of up to 1,000 characters.', 400);
  if (author.length > MAX_NAME) throw new FormError('The name can be up to 60 characters.', 400);
  refuseSpam(author, text);
  return { choice: null, name: author, body: text };
}

/** Stores the one answer of a visitor, and returns the poll as that visitor now sees it. */
export async function answerPoll(request: NextRequest, visitor: string, id: string, form: Form) {
  const { choice, name, body } = readAnswer(form);
  await requireWithinLimit(request, ANSWERS);
  requireFeedbackReady();

  const db = createServiceSupabaseClient();
  await checkVisitor(db, request, visitor, { token: form.turnstileToken, form: 'answer' });

  const { data, error } = await db.rpc('save_poll_answer', {
    p_id: id,
    p_visitor: visitor,
    p_choice: choice,
    p_name: name,
    p_body: body,
  });
  if (error?.code === 'HC001') throw CHECK_FIRST;
  if (error?.code === 'P0002') throw POLL_NOT_FOUND;
  if (error?.code === '22023') throw new FormError('This poll has ended.', 409, 'ended');
  if (error?.code === '23514') throw new FormError('This answer does not fit the poll. Please reload the page.', 400);
  return result({ data, error });
}
