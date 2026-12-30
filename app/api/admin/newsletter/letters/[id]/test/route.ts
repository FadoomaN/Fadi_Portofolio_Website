import { adminRoute } from '@/lib/server/admin-route';
import { testLetter } from '@/lib/server/newsletters';

export const POST = adminRoute<{ id: string }>(({ db, params }) => testLetter(db, params.id));
