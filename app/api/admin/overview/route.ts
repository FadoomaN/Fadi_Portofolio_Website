import { adminRoute } from '@/lib/server/admin-route';
import { loadOverview } from '@/lib/server/overview';

export const GET = adminRoute(({ db }) => loadOverview(db));
