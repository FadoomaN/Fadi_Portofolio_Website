import { InputError } from '@/lib/input-error';
import { isUuid } from '@/lib/uuid';
import { conflict, RouteError, type AdminDatabase } from './admin-route';
import type { ContentKind } from './content-snapshot';
import { deleteOwnRow, loadOwnRow, saveOwnRow } from './own-rows';
import { readPollInput } from './poll-input';
import { result } from './query';

const COLUMNS =
  'id,kind,question,note,choices,status,endsAt:ends_at,onHome:on_home,createdAt:created_at,updatedAt:updated_at,thread:threads(id,title,destination)';
const POLLS = { table: 'polls', columns: COLUMNS, gone: 'This poll no longer exists.' };

type PollRow = {
  id: string;
  kind: 'choice' | 'question';
  question: string;
  note: string;
  choices: { id: string; label: string }[];
  status: 'draft' | 'published';
  endsAt: string | null;
  onHome: boolean;
  createdAt: string;
  updatedAt: string;
  thread: { id: string; title: string; destination: 'projects' | 'journey' } | null;
};
type Count = { poll_id: string; choice: string | null; status: 'pending' | 'published' | 'rejected'; answers: number };
/** An article, draft or template with the poll in its text. What is in the trash counts, because it can come back. */
type Usage = {
  node_id: string;
  kind: ContentKind | 'template';
  item_id: string;
  title: string;
  state: 'public' | 'draft' | 'trashed';
};

async function loadAnswers(db: AdminDatabase) {
  const [counts, usage] = await Promise.all([
    db.rpc('poll_counts').then(result),
    db.rpc('article_usage', { p_type: 'poll' }).then(result),
  ]);
  return { counts: (counts ?? []) as Count[], usage: (usage ?? []) as Usage[] };
}

function stateOf({ status, endsAt }: PollRow) {
  if (status === 'draft') return 'draft';
  return endsAt && Date.parse(endsAt) <= Date.now() ? 'ended' : 'open';
}

const sum = (counts: Count[]) => counts.reduce((total, { answers }) => total + answers, 0);

function present(poll: PollRow, { counts, usage }: Awaited<ReturnType<typeof loadAnswers>>) {
  const own = counts.filter(({ poll_id }) => poll_id === poll.id);
  const { status, thread, choices, ...rest } = poll;
  return {
    ...rest,
    published: status === 'published',
    state: stateOf(poll),
    choices: choices.map((choice) => ({ ...choice, votes: sum(own.filter((count) => count.choice === choice.id)) })),
    thread: thread && {
      id: thread.id,
      title: thread.title,
      on: thread.destination === 'projects' ? 'project' : 'thread',
    },
    answers: sum(own),
    waiting: sum(own.filter((count) => count.status === 'pending')),
    usedOn: usage
      .filter(({ node_id }) => node_id === poll.id)
      .map(({ kind, item_id, title, state }) => ({ kind, id: item_id, title, state })),
  };
}

export async function listPolls(db: AdminDatabase) {
  const [polls, answers] = await Promise.all([
    db.from('polls').select(COLUMNS).order('created_at', { ascending: false }).order('id').then(result),
    loadAnswers(db),
  ]);
  return ((polls ?? []) as unknown as PollRow[]).map((poll) => present(poll, answers));
}

export async function loadPoll(db: AdminDatabase, id: string) {
  const [poll, answers] = await Promise.all([loadOwnRow<PollRow>(db, POLLS, id), loadAnswers(db)]);
  return present(poll, answers);
}

type Input = ReturnType<typeof readPollInput>;

/** The database refuses this too. Here the owner learns which part it is about. */
async function requireAnswersKept(db: AdminDatabase, id: string, { kind, choices }: Input) {
  const counts = ((await db.rpc('poll_counts').then(result)) ?? []) as Count[];
  const own = counts.filter(({ poll_id }) => poll_id === id);
  if (!own.length) return;
  const wasChoice = own.some(({ choice }) => choice !== null);
  if (wasChoice !== (kind === 'choice'))
    throw new InputError('Visitors have already answered, so this stays as it is. Make a new one instead.', 'kind');
  const kept = new Set(choices.map((choice) => choice.id));
  if (own.some(({ choice }) => choice !== null && !kept.has(choice)))
    throw new InputError(
      'A choice that visitors have voted for cannot be removed. You can change its text.',
      'choices',
    );
}

async function requireThread(db: AdminDatabase, { thread_id }: Input) {
  if (!thread_id) return;
  const thread = result(await db.from('threads').select('id').eq('id', thread_id).maybeSingle());
  if (!thread) throw new InputError('This project or thread no longer exists.', 'threadId');
}

export async function savePoll(db: AdminDatabase, id: string, body: Record<string, unknown>) {
  const input = readPollInput(body);
  if (isUuid(id)) await requireAnswersKept(db, id, input);
  await requireThread(db, input);
  try {
    await saveOwnRow(db, POLLS, id, input, body);
  } catch (reason) {
    if (reason instanceof RouteError && reason.failure.code === 'conflict') throw conflict(await loadPoll(db, id));
    throw reason;
  }
  return loadPoll(db, id);
}

/** The answers go with it. */
export async function deletePoll(db: AdminDatabase, id: string) {
  const { usedOn } = await loadPoll(db, id);
  if (usedOn.length) {
    throw new RouteError(409, {
      error: 'This poll is still in an article. Remove it there first.',
      code: 'in_use',
      current: usedOn,
    });
  }
  await deleteOwnRow(db, POLLS, id);
}
