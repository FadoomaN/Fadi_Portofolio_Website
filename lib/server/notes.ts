import { InputError } from '@/lib/input-error';
import type { AdminDatabase } from './admin-route';
import { readText } from './form-fields';
import { deleteOwnRow, saveOwnRow } from './own-rows';
import { result } from './query';

const COLUMNS = 'id,text,pinned,createdAt:created_at,updatedAt:updated_at';
type Note = { id: string; text: string; pinned: boolean; createdAt: string; updatedAt: string };

const NOTES = { table: 'admin_notes', columns: COLUMNS, gone: 'This note no longer exists.' };

export async function listNotes(db: AdminDatabase) {
  return (result(
    await db
      .from('admin_notes')
      .select(COLUMNS)
      .order('pinned', { ascending: false })
      .order('updated_at', { ascending: false }),
  ) ?? []) as Note[];
}

export async function saveNote(db: AdminDatabase, id: string, body: Record<string, unknown>) {
  const text = readText(body, 'text', 'The note', 10_000);
  if (!text) throw new InputError('Write something first.', 'text');
  const { pinned = false } = body;
  if (typeof pinned !== 'boolean') throw new InputError('Choose if the note is pinned.', 'pinned');
  return saveOwnRow<Note>(db, NOTES, id, { text, pinned }, body);
}

export const deleteNote = (db: AdminDatabase, id: string) => deleteOwnRow(db, NOTES, id);
