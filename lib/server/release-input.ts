import { InputError } from '@/lib/input-error';
import { CHANGE_TYPES, DEV_LOG_KINDS, type Change } from '@/lib/projects';

type Fields = Record<string, unknown>;

const MAX_CHANGES = 40;
const MAX_CHANGE = 300;

function isChange(value: unknown): value is Change {
  if (!value || typeof value !== 'object') return false;
  const { type, text, ...others } = value as Fields;
  return CHANGE_TYPES.some((known) => known === type) && typeof text === 'string' && Object.keys(others).length === 0;
}

/** What changed in a release. A draft may still have lines without text. */
export function readDraftChanges(value: unknown): Change[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value) || !value.every(isChange)) throw new InputError('A change is invalid.', 'changes');
  if (value.length > MAX_CHANGES) throw new InputError(`List up to ${MAX_CHANGES} changes.`, 'changes');
  if (value.some(({ text }) => text.length > MAX_CHANGE)) {
    throw new InputError(`A change can be up to ${MAX_CHANGE} characters.`, 'changes');
  }
  return value;
}

/** The columns that make a dev log a release. Changes that were written before it became a log are left out. */
export function readRelease({ kind = 'log', version, changes }: Fields) {
  if (!DEV_LOG_KINDS.some((known) => known === kind)) throw new InputError('Choose log or release.', 'kind');
  const isRelease = kind === 'release';
  if (isRelease && !(typeof version === 'string' && version.trim())) {
    throw new InputError('Add the version of this release before publishing.', 'version');
  }
  const written = readDraftChanges(changes).map(({ type, text }) => ({ type, text: text.trim() }));
  return { kind: kind as string, changes: isRelease ? written.filter(({ text }) => text) : [] };
}
