import { InputError } from '@/lib/input-error';
import { MAX_CHOICES } from '@/lib/polls';
import { isUuid } from '@/lib/uuid';
import { readText, requireFields } from './form-fields';

type Body = Record<string, unknown>;
type Choice = { id: string; label: string };

const FIELDS = ['kind', 'question', 'note', 'choices', 'published', 'endsAt', 'onHome', 'threadId'];
const MAX_LABEL = 120;

const isObject = (value: unknown): value is Body =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function readKind({ kind }: Body) {
  if (kind !== 'choice' && kind !== 'question') throw new InputError('Choose a poll or an open question.', 'kind');
  return kind;
}

function readChoice(value: unknown): Choice {
  if (!isObject(value) || !isUuid(value.id)) throw new InputError('A choice is invalid. Reload the page.', 'choices');
  const label = readText(value, 'label', 'A choice', MAX_LABEL);
  if (!label) throw new InputError('Write something in every choice, or remove the empty ones.', 'choices');
  return { id: value.id.toLowerCase(), label };
}

function readChoices({ choices }: Body) {
  if (!Array.isArray(choices) || choices.length < 2 || choices.length > MAX_CHOICES)
    throw new InputError(`Give visitors 2 to ${MAX_CHOICES} choices.`, 'choices');
  const read = choices.map(readChoice);
  const labels = new Set(read.map(({ label }) => label.toLowerCase()));
  const ids = new Set(read.map(({ id }) => id));
  if (labels.size < read.length || ids.size < read.length) throw new InputError('Two choices are the same.', 'choices');
  return read;
}

function readFlag(body: Body, name: string) {
  const value = body[name];
  if (typeof value !== 'boolean') throw new InputError('This setting must be on or off.', name);
  return value;
}

/** An end that has passed is allowed: that is how the owner closes a poll now. */
function readEnd({ endsAt }: Body) {
  if (endsAt === null || endsAt === '') return null;
  const time = typeof endsAt === 'string' ? Date.parse(endsAt) : NaN;
  if (Number.isNaN(time)) throw new InputError('Choose a valid end, or leave it empty.', 'endsAt');
  return new Date(time).toISOString();
}

function readThread({ threadId }: Body) {
  if (threadId === null || threadId === '') return null;
  if (!isUuid(threadId)) throw new InputError('Choose a project or thread from the list.', 'threadId');
  return threadId;
}

/** Converts the form of a poll to its columns. */
export function readPollInput(body: Body) {
  requireFields(body, FIELDS);
  const kind = readKind(body);
  const question = readText(body, 'question', 'The question', 200);
  if (!question) throw new InputError('Write the question.', 'question');
  return {
    kind,
    question,
    note: readText(body, 'note', 'The note', 500) ?? '',
    choices: kind === 'choice' ? readChoices(body) : [],
    status: readFlag(body, 'published') ? 'published' : 'draft',
    ends_at: readEnd(body),
    on_home: readFlag(body, 'onHome'),
    thread_id: readThread(body),
  };
}
