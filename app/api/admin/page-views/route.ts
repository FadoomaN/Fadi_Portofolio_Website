import { adminRoute } from '@/lib/server/admin-route';
import { loadPageViews } from '@/lib/server/page-views';

export const GET = adminRoute(({ db, request }) => loadPageViews(db, request.nextUrl.searchParams.get('days')));
