import { adminRoute } from '@/lib/server/admin-route';
import { sendLetter } from '@/lib/server/newsletters';

export const POST = adminRoute<{ id: string }>(async ({ db, params, readBody }) =>
  sendLetter(db, params.id, await readBody()),
);
