import { adminRoute } from '@/lib/server/admin-route';
import { listSignIns } from '@/lib/server/sign-ins';

export const GET = adminRoute(({ db }) => listSignIns(db));
