import { revalidatePath } from 'next/cache';
import { adminRoute } from '@/lib/server/admin-route';
import { deletePoll, loadPoll, savePoll } from '@/lib/server/polls';

type Params = { id: string };

/** The list of where a poll is used has its ID in small letters. */
const idOf = ({ id }: Params) => id.toLowerCase();

export const GET = adminRoute<Params>(({ db, params }) => loadPoll(db, idOf(params)));

export const PUT = adminRoute<Params>(async ({ db, params, readBody }) => {
  const poll = await savePoll(db, idOf(params), await readBody());
  // It can be on any page.
  revalidatePath('/', 'layout');
  return poll;
});

export const DELETE = adminRoute<Params>(async ({ db, params }) => {
  await deletePoll(db, idOf(params));
  revalidatePath('/', 'layout');
  return { ok: true };
});
