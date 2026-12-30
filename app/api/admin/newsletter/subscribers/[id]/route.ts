import { adminRoute } from '@/lib/server/admin-route';
import { removeSubscriber } from '@/lib/server/newsletters';

export const DELETE = adminRoute<{ id: string }>(({ db, params }) => removeSubscriber(db, params.id));
