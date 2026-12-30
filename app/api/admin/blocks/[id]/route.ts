import { revalidatePath } from 'next/cache';
import { adminRoute } from '@/lib/server/admin-route';
import { deleteBlock, loadBlock, saveBlock } from '@/lib/server/shared-blocks';

type Params = { id: string };

/** The list of where a block is used has its ID in small letters. */
const idOf = ({ id }: Params) => id.toLowerCase();

export const GET = adminRoute<Params>(({ db, params }) => loadBlock(db, idOf(params)));

export const PUT = adminRoute<Params>(async ({ db, params, readBody }) => {
  const block = await saveBlock(db, idOf(params), await readBody());
  // It can be on any page.
  revalidatePath('/', 'layout');
  return block;
});

export const DELETE = adminRoute<Params>(async ({ db, params }) => {
  await deleteBlock(db, idOf(params));
  return { ok: true };
});
