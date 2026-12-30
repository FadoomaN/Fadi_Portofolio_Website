import { adminRoute } from '@/lib/server/admin-route';
import { testLetter } from '@/lib/server/newsletters';
import { countTestMail } from '@/lib/server/test-mail-limit';

export const POST = adminRoute<{ id: string }>(async ({ db, request, params }) => {
  await countTestMail(request);
  return testLetter(db, params.id);
});
