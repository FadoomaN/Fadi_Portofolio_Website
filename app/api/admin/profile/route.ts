import { revalidatePath } from 'next/cache';
import { InputError } from '@/lib/input-error';
import { adminRoute, conflict, type AdminDatabase } from '@/lib/server/admin-route';
import { readImageInput, storedImage } from '@/lib/server/image-input';
import { readText, readUpdatedAt, requireFields } from '@/lib/server/form-fields';
import { result } from '@/lib/server/query';

const COLUMNS =
  'first_name,last_name,role,kicker,portrait_media_reference,portrait_alt,portrait_focal_x,portrait_focal_y,updated_at';
type Row = {
  first_name: string;
  last_name: string;
  role: string;
  kicker: string;
  portrait_media_reference: string | null;
  portrait_alt: string;
  portrait_focal_x: number;
  portrait_focal_y: number;
  updated_at: string;
};

const present = (row: Row) => ({
  firstName: row.first_name,
  lastName: row.last_name,
  role: row.role,
  kicker: row.kicker,
  portrait: storedImage(row.portrait_media_reference, row.portrait_alt, row.portrait_focal_x, row.portrait_focal_y),
  updatedAt: row.updated_at,
});
const load = async (db: AdminDatabase) =>
  present(result(await db.from('site_profile').select(COLUMNS).eq('id', 1).single()) as Row);

export const GET = adminRoute(({ db }) => load(db));

export const PUT = adminRoute(async ({ db, readBody }) => {
  const body = await readBody();
  requireFields(body, ['firstName', 'lastName', 'role', 'kicker', 'portrait']);
  const required = (name: string, label: string, max: number) => {
    const text = readText(body, name, label, max);
    if (!text) throw new InputError(`${label} is required.`, name);
    return text;
  };
  const portrait = readImageInput(body.portrait, 'portrait', 'The portrait');
  const focalY = portrait?.focalY ?? 50;
  const saved = result(
    await db
      .from('site_profile')
      .update({
        first_name: required('firstName', 'First name', 80),
        last_name: required('lastName', 'Last name', 80),
        role: required('role', 'Professional title', 120),
        kicker: required('kicker', 'Introduction label', 80),
        portrait_media_reference: portrait?.src ?? null,
        portrait_alt: portrait?.alt ?? '',
        portrait_focal_x: portrait?.focalX ?? 50,
        portrait_focal_y: focalY,
        // For the version of the site from before the focal point.
        portrait_object_position: focalY < 34 ? 'top' : focalY > 66 ? 'bottom' : 'center',
      })
      .eq('id', 1)
      .eq('updated_at', readUpdatedAt(body))
      .select(COLUMNS)
      .maybeSingle(),
  ) as Row | null;
  if (!saved) throw conflict(await load(db));
  revalidatePath('/');
  return present(saved);
});
