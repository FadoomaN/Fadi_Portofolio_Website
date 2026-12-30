import { revalidatePath } from 'next/cache';
import { adminRoute } from '@/lib/server/admin-route';
import { deleteExperience, listExperiences, saveExperience, sortExperiences } from '@/lib/server/experiences';

export const GET = adminRoute(async ({ db }) => ({ experiences: await listExperiences(db) }));

export const POST = adminRoute(async ({ db, userId, readBody }) => {
  const experience = await saveExperience(db, userId, await readBody());
  revalidatePath('/experiences');
  return { ok: true, experience };
});

export const PUT = adminRoute(async ({ db, readBody }) => {
  const experiences = await sortExperiences(db, await readBody());
  revalidatePath('/experiences');
  return { experiences };
});

export const DELETE = adminRoute(async ({ db, readBody }) => {
  await deleteExperience(db, await readBody());
  revalidatePath('/experiences');
  return { ok: true };
});
