import type { NextRequest } from 'next/server';
import { requestHostname } from '@/lib/hosts';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import { isUuid } from '@/lib/uuid';
import { loadCommentRules, shouldHold } from './comment-rules';
import { commentsReady, refuseSpam, verifyHuman } from './form-checks';
import { FormError } from './public-form';
import { withinLimit, type RequestLimit } from './request-limit';

type Form = Record<string, unknown>;

// Several visitors can share one address, so these allow more than one browser may send.
const COMMENTS: RequestLimit = { action: 'comment', limit: 20, seconds: 10 * 60 };
const REACTIONS: RequestLimit = { action: 'reaction', limit: 120, seconds: 10 * 60 };

async function requireWithinLimit(request: NextRequest, limit: RequestLimit) {
  if (!(await withinLimit(request, limit))) throw new FormError('Please wait before sending more feedback.', 429);
}

/** The errors that the database functions raise, as answers to the visitor. */
function refuse(code: string, answers: Record<string, FormError>, otherwise: FormError): never {
  throw answers[code] ?? otherwise;
}

/** Stores a like (1), a dislike (-1) or neither (0), and returns the new counts. */
export async function react(request: NextRequest, visitor: string, entry: string, { value }: Form) {
  if (value !== 1 && value !== -1 && value !== 0) throw new FormError('Invalid reaction.', 400);
  await requireWithinLimit(request, REACTIONS);

  const { data, error } = await createServiceSupabaseClient().rpc('submit_entry_feedback', {
    p_entry: entry,
    p_visitor: visitor,
    p_action: 'reaction',
    p_value: value,
  });
  if (error) {
    refuse(
      error.code,
      {
        P0001: new FormError('Please wait before sending more feedback.', 429),
        P0002: new FormError('Entry not found.', 404),
      },
      new FormError('Feedback could not be saved. Please try again.', 503),
    );
  }
  return data;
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

/** Publishes a comment that passes the checks, or holds it for the owner. Returns the comments of the entry. */
export async function comment(request: NextRequest, visitor: string, entry: string, form: Form) {
  const { author, text, requestId } = readComment(form);
  await requireWithinLimit(request, COMMENTS);
  if (!commentsReady()) throw new FormError('Comments are temporarily unavailable. Please try again later.', 503);
  await verifyHuman(form.turnstileToken, requestHostname(request), 'comment');

  const tooMany = new FormError('Please wait before sending more comments.', 429);
  const db = createServiceSupabaseClient();
  const { error: refused } = await db.rpc('reserve_comment_check', { p_entry: entry, p_visitor: visitor });
  if (refused) refuse(refused.code, { P0001: tooMany }, new FormError('Comments are unavailable for this entry.', 400));

  refuseSpam(author, text);

  const isHeld = shouldHold(await loadCommentRules(db), author, text);

  // Sending the same request again does not publish the comment twice.
  const { data, error } = await db.rpc('publish_checked_comment', {
    p_entry: entry,
    p_visitor: visitor,
    p_name: author,
    p_body: text,
    p_request: requestId,
    p_held: isHeld,
  });
  if (error) {
    refuse(
      error.code,
      {
        P0001: tooMany,
        22023: new FormError('This comment was already posted or comments are closed.', 400),
      },
      new FormError('The comment could not be saved. Please try again.', 503),
    );
  }
  return data;
}
