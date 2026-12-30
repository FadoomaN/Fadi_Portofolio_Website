import { adminRoute } from '@/lib/server/admin-route';
import { deleteMedia, describeMedia } from '@/lib/server/media-library';

export const PATCH = adminRoute<{ id: string }>(async ({ db, params, readBody }) =>
  describeMedia(db, params.id, await readBody()),
);

export const DELETE = adminRoute<{ id: string }>(async ({ db, params, readBody }) => {
  await deleteMedia(db, params.id, await readBody());
  return { ok: true };
});
