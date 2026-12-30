import { adminRoute } from '@/lib/server/admin-route';
import { deleteTemplate, loadTemplate, saveTemplate } from '@/lib/server/templates';

type Params = { id: string };

export const GET = adminRoute<Params>(({ db, params }) => loadTemplate(db, params.id));

export const PUT = adminRoute<Params>(async ({ db, params, readBody }) =>
  saveTemplate(db, params.id, await readBody()),
);

export const DELETE = adminRoute<Params>(async ({ db, params }) => {
  await deleteTemplate(db, params.id);
  return { ok: true };
});
