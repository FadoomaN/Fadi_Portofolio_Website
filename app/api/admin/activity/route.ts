import { listActivity } from '@/lib/server/activity';
import { adminRoute } from '@/lib/server/admin-route';

export const GET = adminRoute(({ db, request }) => listActivity(db, request.nextUrl.searchParams.get('before')));
