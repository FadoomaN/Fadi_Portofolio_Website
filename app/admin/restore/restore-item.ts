import { AdminRequestError } from '../admin-request';
import { itemApi, type Snapshot } from '../content/content-api';
import type { CopiedItem } from './read-copy';

/** The same content can have its fields in another order. */
function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (typeof value !== 'object' || value === null) return value;
  const entries = Object.entries(value).sort(([a], [b]) => a.localeCompare(b));
  return Object.fromEntries(entries.map(([name, part]) => [name, sorted(part)]));
}

export const isSame = (one: Snapshot, other: Snapshot) => JSON.stringify(sorted(one)) === JSON.stringify(sorted(other));

/**
 * Makes the item in the copy a draft. Visitors see what they saw before, until the owner publishes it.
 * Gives false when the item already says the same.
 */
export async function restoreItem({ kind, id, snapshot }: CopiedItem) {
  const api = itemApi(kind, id);
  const present = await api.load().catch((reason) => {
    if (reason instanceof AdminRequestError && reason.status === 404) return null;
    throw reason;
  });
  if (!present) {
    await api.saveDraft(snapshot, 0);
    return true;
  }

  const isTrashed = present.state === 'trashed';
  const now = present.draft ?? present.live;
  const isUnchanged = now !== null && isSame(now, snapshot);
  if (isUnchanged && !isTrashed) return false;

  const { version } = isTrashed ? await api.recover(present.version) : present;
  if (isUnchanged) return true;
  // The draft of now is kept in the history. What is public is there already.
  if (present.draft) await api.setAside(present.draft);
  await api.saveDraft(snapshot, version);
  return true;
}
