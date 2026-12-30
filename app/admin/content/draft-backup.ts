import type { ContentKind, Snapshot } from './content-api';

export type Backup = { snapshot: Snapshot; baseVersion: number };

/** Keeps text that has not reached the server on this device, for a crash or a closed tab. */
export function draftBackup(kind: ContentKind, id: string) {
  const key = `admin-draft:${kind}:${id}`;
  return {
    read(): Backup | null {
      try {
        return JSON.parse(localStorage.getItem(key) ?? 'null') as Backup | null;
      } catch {
        return null;
      }
    },
    // Storage can be full or blocked. The server copy is the one that counts, so that is not an error.
    keep(backup: Backup) {
      try {
        localStorage.setItem(key, JSON.stringify(backup));
      } catch {}
    },
    clear() {
      try {
        localStorage.removeItem(key);
      } catch {}
    },
  };
}

export type BackupStore = ReturnType<typeof draftBackup>;

/** An item gets its ID here and exists on the server after the first save. This remembers it over a reload. */
const newKey = (id: string) => `admin-new:${id}`;
export const markAsNew = (id: string, fields: Snapshot['fields']) => {
  try {
    sessionStorage.setItem(newKey(id), JSON.stringify(fields));
  } catch {}
};
/** What a new item starts with, or null when the item is not new. */
export const readNewMark = (id: string): Snapshot['fields'] | null => {
  try {
    return JSON.parse(sessionStorage.getItem(newKey(id)) ?? 'null');
  } catch {
    return null;
  }
};
