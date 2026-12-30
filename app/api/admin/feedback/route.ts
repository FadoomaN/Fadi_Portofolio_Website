import { adminRoute } from '@/lib/server/admin-route';
import { result } from '@/lib/server/query';

/** The likes, dislikes and comments of every page that has any, with the latest activity first. */
export const GET = adminRoute(async ({ db }) => {
  const rows = result(await db.rpc('feedback_by_page')) as Record<string, unknown>[];
  return { pages: rows.map(({ kind, latest_at, ...counts }) => ({ on: kind, ...counts, latestAt: latest_at })) };
});
