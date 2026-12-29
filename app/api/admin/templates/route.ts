import { adminRoute } from '@/lib/server/admin-route';
import { listTemplates } from '@/lib/server/templates';

export const GET = adminRoute(async ({ db }) => ({ templates: await listTemplates(db) }));
