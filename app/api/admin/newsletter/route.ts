import { adminRoute } from '@/lib/server/admin-route';
import { loadNewsletter, saveNewsletterSettings } from '@/lib/server/newsletters';

export const GET = adminRoute(({ db }) => loadNewsletter(db));

export const PUT = adminRoute(async ({ db, readBody }) => saveNewsletterSettings(db, await readBody()));
