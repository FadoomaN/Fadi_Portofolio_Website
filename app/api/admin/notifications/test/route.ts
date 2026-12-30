import { adminRoute } from '@/lib/server/admin-route';
import { sendTestMail } from '@/lib/server/owner-notifications';

export const POST = adminRoute(({ db }) => sendTestMail(db));
