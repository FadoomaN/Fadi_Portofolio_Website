import { adminRoute } from '@/lib/server/admin-route';
import { listPolls } from '@/lib/server/polls';

export const GET = adminRoute(async ({ db }) => ({ polls: await listPolls(db) }));
