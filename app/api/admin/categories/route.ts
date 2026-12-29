import { revalidatePath } from 'next/cache';
import { InputError } from '@/lib/input-error';
import { adminRoute, RouteError, type AdminDatabase } from '@/lib/server/admin-route';
import { isUuid } from '@/lib/server/project-input';
import { result } from '@/lib/server/query';

const gone = () =>
  new RouteError(404, { error: 'This category no longer exists. Refresh the list.', code: 'not_found' });

function readName(value: unknown) {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (name.length < 2 || name.length > 60 || !slug)
    throw new InputError('Use a short category name (2–60 characters).', 'name');
  return { name, slug };
}

function readId(value: unknown) {
  if (!isUuid(value)) throw new InputError('Choose a category.');
  return value;
}

function check({ error }: { error: { code: string; message: string } | null }) {
  if (error?.code === '23505') throw new InputError('That category is already in the list.', 'name');
  if (error?.code === 'P0002') throw gone();
  if (error) throw new Error(error.message);
}

async function load(db: AdminDatabase) {
  const [categories, threads] = await Promise.all([
    db.from('journey_categories').select('id,name').order('sort_order').order('name').then(result),
    db.from('threads').select('category').eq('destination', 'journey').then(result),
  ]);
  return {
    categories: (categories ?? []).map(({ id, name }) => ({
      id,
      name,
      threads: (threads ?? []).filter(({ category }) => category === name).length,
    })),
  };
}

export const GET = adminRoute(({ db }) => load(db));

export const POST = adminRoute(async ({ db, readBody }) => {
  const added = await db
    .from('journey_categories')
    .insert({ ...readName((await readBody()).name), sort_order: 100 })
    .select('id,name')
    .single();
  check(added);
  return { category: added.data };
});

/** Renames a category, in its threads as well. */
export const PATCH = adminRoute(async ({ db, readBody }) => {
  const body = await readBody();
  const { name, slug } = readName(body.name);
  check(await db.rpc('rename_category', { p_id: readId(body.id), p_name: name, p_slug: slug }));
  revalidatePath('/journey', 'layout');
  return load(db);
});

/** Sets the order. The list must hold every category once. */
export const PUT = adminRoute(async ({ db, readBody }) => {
  const { ids } = await readBody();
  const { categories } = await load(db);
  if (!Array.isArray(ids) || ids.length !== categories.length || categories.some(({ id }) => !ids.includes(id))) {
    throw new RouteError(409, {
      error: 'The categories have changed. Check the order again.',
      code: 'conflict',
      current: categories,
    });
  }
  check(await db.rpc('sort_categories', { p_ids: ids }));
  revalidatePath('/journey', 'layout');
  return load(db);
});

export const DELETE = adminRoute(async ({ db, readBody }) => {
  const id = readId((await readBody()).id);
  // The database refuses to delete a category that a thread uses.
  const deleted = await db.from('journey_categories').delete().eq('id', id).select('id').maybeSingle();
  check(deleted);
  if (!deleted.data) {
    const category = (await load(db)).categories.find((candidate) => candidate.id === id);
    if (!category) throw gone();
    throw new RouteError(409, {
      error: 'Move the threads in this category to another one first.',
      code: 'in_use',
      current: category,
    });
  }
  revalidatePath('/journey', 'layout');
  return { ok: true };
});
