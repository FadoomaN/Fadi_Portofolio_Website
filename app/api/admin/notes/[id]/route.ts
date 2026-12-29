import { adminRoute } from '@/lib/server/admin-route';
import { deleteNote, saveNote } from '@/lib/server/notes';

export const PUT = adminRoute<{ id: string }>(async ({ db, params, readBody }) =>
  saveNote(db, params.id, await readBody()),
);

export const DELETE = adminRoute<{ id: string }>(async ({ db, params }) => {
  await deleteNote(db, params.id);
  return { ok: true };
});
