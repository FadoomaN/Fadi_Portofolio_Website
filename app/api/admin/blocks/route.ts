import { adminRoute } from '@/lib/server/admin-route';
import { listBlocks } from '@/lib/server/shared-blocks';

export const GET = adminRoute(async ({ db }) => ({ blocks: await listBlocks(db) }));
