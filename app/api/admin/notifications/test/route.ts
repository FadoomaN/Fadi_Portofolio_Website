import { adminRoute } from '@/lib/server/admin-route';
import { sendTestMail } from '@/lib/server/owner-notifications';
import { countTestMail } from '@/lib/server/test-mail-limit';

export const POST = adminRoute(async ({ db, request }) => {
  await countTestMail(request);
  return sendTestMail(db);
});
