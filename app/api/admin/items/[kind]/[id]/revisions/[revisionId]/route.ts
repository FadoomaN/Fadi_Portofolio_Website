import { adminRoute } from '@/lib/server/admin-route';
import { loadRevision, readTarget } from '@/lib/server/content-items';

export const GET = adminRoute<{ kind: string; id: string; revisionId: string }>(async ({ db, params }) =>
  loadRevision(db, readTarget(params).id, params.revisionId),
);
