import { InputError } from '@/lib/input-error';
import { isUuid } from '@/lib/uuid';
import type { AdminDatabase } from './admin-route';
import { INVALID_PAGE, olderThan, splitPage } from './list-cursor';
import { result } from './query';

/** The written answers to open questions. Votes are only counted. */
const COLUMNS = 'id,author_name,body,status,created_at,polls(id,question)';
type AnswerRow = {
  id: string;
  author_name: string;
  body: string;
  status: 'pending' | 'published' | 'rejected';
  created_at: string;
  polls: { id: string; question: string };
};

const STATES = { pending: 'waiting', published: 'published', rejected: 'hidden' } as const;
const STATUS = { published: 'published', hidden: 'rejected' } as const;
const PAGE = 50;

const present = ({ id, author_name, body, status, created_at, polls }: AnswerRow) => ({
  id,
  author: author_name,
  body,
  state: STATES[status],
  createdAt: created_at,
  poll: polls,
});

type Choice = { poll: string | null; state: string | null; before: string | null };

export async function listAnswers(db: AdminDatabase, { poll, state, before }: Choice) {
  let query = db
    .from('poll_answers')
    .select(COLUMNS)
    .not('body', 'is', null)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE + 1);
  if (poll) {
    if (!isUuid(poll)) throw new InputError('Unknown poll.');
    query = query.eq('poll_id', poll);
  }
  if (state) {
    const status = Object.entries(STATES).find(([, known]) => known === state)?.[0];
    if (!status) throw new InputError('Unknown state.');
    query = query.eq('status', status);
  }
  if (before) query = query.or(olderThan(before));
  const answer = await query;
  // The cursor has the right form but names a date that does not exist.
  if (answer.error?.code === '22008') throw INVALID_PAGE;
  const { page, next } = splitPage((result(answer) ?? []) as unknown as AnswerRow[], PAGE);
  return { answers: page.map(present), next };
}

export async function setAnswerState(db: AdminDatabase, ids: string[], state: unknown) {
  if (state !== 'published' && state !== 'hidden') throw new InputError('Choose a valid state.', 'state');
  const rows = result(
    await db
      .from('poll_answers')
      .update({ status: STATUS[state] })
      .in('id', ids)
      .not('body', 'is', null)
      .select(COLUMNS),
  );
  return ((rows ?? []) as unknown as AnswerRow[]).map(present);
}

/** It cannot be undone, and the visitor can then answer again. */
export async function deleteAnswers(db: AdminDatabase, ids: string[]) {
  result(await db.from('poll_answers').delete().in('id', ids).not('body', 'is', null));
}
