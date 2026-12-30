import type { NextRequest } from 'next/server';
import { requestHostname } from '@/lib/hosts';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import type { FeedbackPage } from '@/lib/content';
import { isUuid } from '@/lib/uuid';
import { loadCommentRules, shouldHold } from './comment-rules';
import { refuseSpam, verifyHuman } from './form-checks';
import { FormError } from './public-form';
import { result } from './query';
import type { RequestLimit } from './request-limit';
import { CHECK_FIRST, checkVisitor, requireFeedbackReady, requireWithinLimit, TOO_MUCH } from './visitor-check';

type Form = Record<string, unknown>;

const PAGE_KINDS = ['project', 'thread', 'story'] as const;

// Several visitors can share one address, so these allow more than one browser may send.
const COMMENTS: RequestLimit = { action: 'comment', limit: 20, seconds: 10 * 60 };
const REACTIONS: RequestLimit = { action: 'reaction', limit: 120, seconds: 10 * 60 };

const NOT_FOUND = new FormError('This page was not found.', 404);

export function readFeedbackPage(kind: unknown, id: unknown): FeedbackPage {
  const known = PAGE_KINDS.find((name) => name === kind);
  if (!known || !isUuid(id)) throw new FormError('Invalid page.', 400);
  return { kind: known, id };
}

/** Stores a like (1), a dislike (-1) or neither (0), and returns the new counts. */
export async function react(request: NextRequest, visitor: string, { kind, id }: FeedbackPage, form: Form) {
  const { value, turnstileToken } = form;
  if (value !== 1 && value !== -1 && value !== 0) throw new FormError('Invalid reaction.', 400);
  await requireWithinLimit(request, REACTIONS);
  requireFeedbackReady();

  const db = createServiceSupabaseClient();
  await checkVisitor(db, request, visitor, { token: turnstileToken, form: 'reaction' });

  const { data, error } = await db.rpc('save_reaction', {
    p_kind: kind,
    p_id: id,
    p_visitor: visitor,
    p_value: value,
  });
  if (error?.code === 'HC001') throw CHECK_FIRST;
  if (error?.code === 'P0002') throw NOT_FOUND;
  return result({ data, error });
}

function readComment({ name, body, requestId }: Form) {
  const author = typeof name === 'string' ? name.trim() : '';
  const text = typeof body === 'string' ? body.trim() : '';
  const isComplete = author.length >= 2 && author.length <= 60 && text.length >= 1 && text.length <= 2000;
  if (!isComplete || !isUuid(requestId)) {
    throw new FormError('Enter your name (2–60 characters) and a comment (up to 2,000 characters).', 400);
  }
  return { author, text, requestId };
}

/** Publishes a comment that passes the checks, or holds it for the owner. Returns the feedback on the page. */
export async function comment(request: NextRequest, visitor: string, { kind, id }: FeedbackPage, form: Form) {
  const { author, text, requestId } = readComment(form);
  await requireWithinLimit(request, COMMENTS);
  requireFeedbackReady();
  await verifyHuman(form.turnstileToken, requestHostname(request), 'comment');
  refuseSpam(author, text);

  const db = createServiceSupabaseClient();
  const { data, error } = await db.rpc('save_comment', {
    p_kind: kind,
    p_id: id,
    p_visitor: visitor,
    p_name: author,
    p_body: text,
    p_request: requestId,
    p_held: shouldHold(await loadCommentRules(db), author, text),
  });
  if (error?.code === 'P0001') throw TOO_MUCH;
  if (error?.code === 'P0002') throw NOT_FOUND;
  if (error?.code === '22023') throw new FormError('This comment was already posted or comments are closed.', 400);
  return result({ data, error });
}
