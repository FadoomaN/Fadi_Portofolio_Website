import type { NextRequest } from 'next/server';
import { readPublicCursor } from '@/lib/server/list-cursor';
import { feedbackSettings } from '@/lib/server/form-checks';
import { answerPoll, POLL_NOT_FOUND } from '@/lib/server/poll-answer';
import {
  failedForm,
  FEEDBACK_COOKIE,
  privateJson,
  readPublicForm,
  readVisitor,
  rememberVisitor,
} from '@/lib/server/public-form';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isUuid } from '@/lib/uuid';

type Context = { params: Promise<{ id: string }> };

async function readPollId({ params }: Context) {
  const { id } = await params;
  if (!isUuid(id)) throw POLL_NOT_FOUND;
  return id;
}

/** A poll as this visitor sees it. `before` and `beforeId` name the last written answer already shown. */
export async function GET(request: NextRequest, context: Context) {
  try {
    const id = await readPollId(context);
    const visitor = request.cookies.get(FEEDBACK_COOKIE)?.value;
    const db = await createServerSupabaseClient();
    const { data, error } = await db.rpc('read_poll', {
      p_id: id,
      p_visitor: isUuid(visitor) ? visitor : null,
      ...readPublicCursor(request.nextUrl.searchParams),
    });
    if (error?.code === 'P0002') throw POLL_NOT_FOUND;
    if (error) throw new Error(error.message);
    return privateJson({ ...data, ...feedbackSettings() });
  } catch (reason) {
    return failedForm(reason, 'This poll is temporarily unavailable. Please try again.');
  }
}

/** Stores the visitor's answer. The cookie is set only when it was accepted. */
export async function POST(request: NextRequest, context: Context) {
  try {
    const id = await readPollId(context);
    const form = await readPublicForm(request);
    const visitor = readVisitor(request, FEEDBACK_COOKIE);
    const poll = await answerPoll(request, visitor, id, form);
    return rememberVisitor(request, privateJson({ ...poll, ...feedbackSettings() }), FEEDBACK_COOKIE, visitor);
  } catch (reason) {
    return failedForm(reason, 'Your answer was not saved. Please try again.');
  }
}
