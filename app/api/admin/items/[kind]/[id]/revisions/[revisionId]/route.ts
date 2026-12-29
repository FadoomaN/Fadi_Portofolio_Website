import { adminRoute, RouteError } from '@/lib/server/admin-route';
import { readTarget } from '@/lib/server/content-items';
import { isUuid } from '@/lib/server/project-input';

export const GET = adminRoute<{ kind: string; id: string; revisionId: string }>(async ({ db, params }) => {
  const { id } = readTarget(params);
  const missing = new RouteError(404, { error: 'This version is no longer kept.', code: 'not_found' });
  if (!isUuid(params.revisionId)) throw missing;
  const { data, error } = await db.from('content_revisions')
    .select('id,state,snapshot,createdAt:created_at').eq('item_id', id).eq('id', params.revisionId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw missing;
  return data;
});
