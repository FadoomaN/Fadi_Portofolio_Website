import { revalidatePath } from 'next/cache';
import { adminRoute } from '@/lib/server/admin-route';
import { deleteBlock, loadBlock, saveBlock } from '@/lib/server/shared-blocks';

type Params = { id: string };

export const GET = adminRoute<Params>(({ db, params }) => loadBlock(db, params.id));

export const PUT = adminRoute<Params>(async ({ db, params, readBody }) => {
  const block = await saveBlock(db, params.id, await readBody());
  // It can be on any page.
  revalidatePath('/', 'layout');
  return block;
});

export const DELETE = adminRoute<Params>(async ({ db, params }) => {
  await deleteBlock(db, params.id);
  return { ok: true };
});
