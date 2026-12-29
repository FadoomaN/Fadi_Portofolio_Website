import { adminRoute } from '@/lib/server/admin-route';
import { loadItem, readTarget } from '@/lib/server/content-items';

export const GET = adminRoute<{ kind: string; id: string }>(async ({ db, params }) => {
  const { kind, id } = readTarget(params);
  return loadItem(db, kind, id);
});
