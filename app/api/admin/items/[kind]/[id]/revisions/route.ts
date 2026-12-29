import { adminRoute } from '@/lib/server/admin-route';
import { readTarget } from '@/lib/server/content-items';

export const GET = adminRoute<{ kind: string; id: string }>(async ({ db, params }) => {
  const { id } = readTarget(params);
  const { data, error } = await db
    .from('content_revisions')
    .select('id,state,title:snapshot->>title,createdAt:created_at')
    .eq('item_id', id)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return { revisions: data };
});
