import { adminRoute } from '@/lib/server/admin-route';
import { callForItem, loadItem, readBaseVersion, readTarget } from '@/lib/server/content-items';
import { publicPathOf } from '@/lib/server/public-path';

export const GET = adminRoute<{ kind: string; id: string }>(async ({ db, params }) => {
  const { kind, id } = readTarget(params);
  // Without its address, the item can still be edited.
  const [item, publicPath] = await Promise.all([
    loadItem(db, kind, id),
    publicPathOf(db, kind, id).catch(() => undefined),
  ]);
  return { ...item, publicPath };
});

/** Deletes an item in the trash, with its history. It cannot be undone. */
export const DELETE = adminRoute<{ kind: string; id: string }>(async ({ db, params, readBody }) => {
  const { kind, id } = readTarget(params);
  await callForItem(db, kind, id, 'delete_content', { p_base_version: readBaseVersion(await readBody()) });
  return { ok: true };
});
