import { InputError } from '@/lib/input-error';
import { isUuid } from '@/lib/uuid';
import { conflict, RouteError, type AdminDatabase } from './admin-route';
import { readText, readUpdatedAt } from './form-fields';
import { result } from './query';

const COLUMNS = 'id,text,pinned,createdAt:created_at,updatedAt:updated_at';
type Note = { id: string; text: string; pinned: boolean; createdAt: string; updatedAt: string };

const gone = () => new RouteError(404, { error: 'This note no longer exists.', code: 'not_found' });

function readId(id: string) {
  if (!isUuid(id)) throw gone();
  return id;
}

export async function listNotes(db: AdminDatabase) {
  return (result(
    await db
      .from('admin_notes')
      .select(COLUMNS)
      .order('pinned', { ascending: false })
      .order('updated_at', { ascending: false }),
  ) ?? []) as Note[];
}

const find = async (db: AdminDatabase, id: string) =>
  result(await db.from('admin_notes').select(COLUMNS).eq('id', id).maybeSingle()) as Note | null;

/** A new note has no `updatedAt`. Its ID comes from the browser, so sending it twice adds it once. */
export async function saveNote(db: AdminDatabase, noteId: string, body: Record<string, unknown>) {
  const id = readId(noteId);
  const text = readText(body, 'text', 'The note', 10_000);
  if (!text) throw new InputError('Write something first.', 'text');
  const { pinned = false } = body;
  if (typeof pinned !== 'boolean') throw new InputError('Choose if the note is pinned.', 'pinned');
  const notes = db.from('admin_notes');
  const { data, error } = await (
    body.updatedAt === null
      ? notes.insert({ id, text, pinned })
      : notes.update({ text, pinned }).eq('id', id).eq('updated_at', readUpdatedAt(body))
  )
    .select(COLUMNS)
    .maybeSingle();
  if (error && error.code !== '23505') throw new Error(error.message);
  if (data) return data as Note;
  const current = await find(db, id);
  throw current ? conflict(current) : gone();
}

export async function deleteNote(db: AdminDatabase, id: string) {
  result(await db.from('admin_notes').delete().eq('id', readId(id)));
}
