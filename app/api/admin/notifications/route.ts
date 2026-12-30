import { adminRoute } from '@/lib/server/admin-route';
import { loadNotifications, saveNotifications } from '@/lib/server/owner-notifications';

export const GET = adminRoute(({ db }) => loadNotifications(db));

export const PUT = adminRoute(async ({ db, readBody }) => saveNotifications(db, await readBody()));
