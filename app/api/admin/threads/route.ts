import { revalidatePath } from 'next/cache';
import { adminRoute, RouteError, type AdminDatabase } from '@/lib/server/admin-route';
import { InputError } from '@/lib/input-error';
import { readThreadInput } from '@/lib/server/project-input';
import { isUuid } from '@/lib/uuid';

const COLUMNS =
  'id, title, slug, destination, category, description, technical_description, cover_media_reference, cover_position_x, cover_position_y, github_url, live_url, tags, status, featured, sort_order, comments_enabled, updated_at';
const gone = () => new RouteError(404, { error: 'This thread no longer exists. Refresh the list.', code: 'not_found' });

async function findThread(db: AdminDatabase, id: string) {
  const { data, error } = await db
    .from('threads')
    .select('id, updated_at')
    .eq('id', id)
    .eq('destination', 'journey')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw gone();
  return data;
}

/** Creates a journey thread, or changes one that is still as the editor loaded it. */
export const POST = adminRoute(async ({ db, userId, readBody }) => {
  const body = await readBody();
  const { id, fields } = readThreadInput(body);
  if (fields.category) {
    const { data, error } = await db
      .from('journey_categories')
      .select('name')
      .eq('name', fields.category)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new InputError('Choose a category from the list.', 'category');
  }
  const { data: thread, error } = id
    ? await db
        .from('threads')
        .update(fields)
        .eq('id', id)
        .eq('destination', 'journey')
        .eq('updated_at', String(body.updatedAt))
        .select(COLUMNS)
        .maybeSingle()
    : await db
        .from('threads')
        .insert({ ...fields, destination: 'journey', created_by: userId })
        .select(COLUMNS)
        .single();
  if (error?.code === '23505') throw new InputError('That address is already in use.', 'slug');
  if (error) throw new Error(error.message);
  if (!thread) {
    await findThread(db, id!);
    throw new RouteError(409, {
      error: 'This thread was changed somewhere else since you opened it. Copy what you need, then reload the page.',
      code: 'conflict',
    });
  }
  revalidatePath('/');
  revalidatePath('/journey', 'layout');
  return { thread };
});

/** Deletes a thread without stories. Stories in the trash go with it. */
export const DELETE = adminRoute(async ({ db, readBody }) => {
  const { id } = await readBody();
  if (!isUuid(id)) throw new InputError('Choose a thread to delete.');
  await findThread(db, id);
  const [stories, trashed] = await Promise.all([
    db.from('thread_subthreads').select('id').eq('thread_id', id),
    db.from('content_items').select('id').eq('kind', 'journey').not('trashed_at', 'is', null),
  ]);
  if (stories.error || trashed.error) throw new Error((stories.error ?? trashed.error)!.message);
  const inTrash = new Set(trashed.data.map((item) => item.id));
  if (stories.data.some((story) => !inTrash.has(story.id)))
    throw new InputError('Move the stories of this thread to the trash first.');
  const { error } = await db.from('threads').delete().eq('id', id).eq('destination', 'journey');
  if (error) throw new Error(error.message);
  revalidatePath('/');
  revalidatePath('/journey', 'layout');
  return { ok: true };
});
