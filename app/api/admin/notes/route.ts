import { adminRoute } from '@/lib/server/admin-route';
import { listNotes } from '@/lib/server/notes';

export const GET = adminRoute(async ({ db }) => ({ notes: await listNotes(db) }));
