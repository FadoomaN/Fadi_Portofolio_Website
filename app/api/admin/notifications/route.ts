import { after } from 'next/server';
import { adminRoute } from '@/lib/server/admin-route';
import { loadNotifications, saveNotifications } from '@/lib/server/owner-notifications';
import { reportSignIns } from '@/lib/server/sign-ins';

export const GET = adminRoute(({ db }) => loadNotifications(db));

export const PUT = adminRoute(async ({ db, readBody }) => {
  const saved = await saveNotifications(db, await readBody());
  // Tells the earlier address now. The regular round does it when this fails.
  after(() => reportSignIns().catch((reason) => console.error('The earlier address could not be told yet', reason)));
  return saved;
});
