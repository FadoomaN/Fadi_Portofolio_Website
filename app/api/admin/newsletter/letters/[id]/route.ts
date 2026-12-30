import { adminRoute } from '@/lib/server/admin-route';
import { deleteLetter, saveLetter } from '@/lib/server/newsletters';

export const PUT = adminRoute<{ id: string }>(async ({ db, params, readBody }) =>
  saveLetter(db, params.id, await readBody()),
);

export const DELETE = adminRoute<{ id: string }>(async ({ db, params }) => {
  await deleteLetter(db, params.id);
  return { ok: true };
});
