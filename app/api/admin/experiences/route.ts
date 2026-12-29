import { revalidatePath } from 'next/cache';
import { InputError } from '@/lib/input-error';
import { adminRoute, RouteError } from '@/lib/server/admin-route';
import { readImageInput, storedImage } from '@/lib/server/image-input';
import { readDate, readInteger, readText } from '@/lib/server/form-fields';
import { isUuid } from '@/lib/uuid';

type Body = Record<string, unknown>;

const EMPLOYMENT_TYPES = ['full-time', 'part-time', 'internship', 'contract', 'freelance', 'education', 'other'];
const STATUSES = ['draft', 'published', 'archived'];
const COLUMNS =
  'id, organization, role, employment_type, location, summary, start_date, end_date, is_current, status, sort_order, updated_at, image_reference, image_alt, image_focal_x, image_focal_y';

function readRecord(body: Body) {
  const required = (key: string, label: string) => {
    const text = readText(body, key, label, 140);
    if (!text) throw new InputError(`${label} is required.`, key);
    return text;
  };
  const oneOf = (key: string, label: string, options: string[]) => {
    const value = body[key];
    if (typeof value !== 'string' || !options.includes(value)) throw new InputError(`Choose a valid ${label}.`, key);
    return value;
  };
  const isCurrent = body.isCurrent === true;
  const startDate = readDate(body, 'startDate', 'Start date');
  if (!startDate) throw new InputError('Start date is required.', 'startDate');
  const endDate = isCurrent ? null : (readDate(body, 'endDate', 'End date') ?? null);
  if (endDate && endDate < startDate) throw new InputError('The end date cannot be before the start date.', 'endDate');

  // The present form has no image, so a save without the field keeps the stored one.
  const image = body.image === undefined ? undefined : readImageInput(body.image, 'image', 'The image');

  return {
    organization: required('organization', 'Organization'),
    role: required('role', 'Role'),
    employment_type: oneOf('employmentType', 'type', EMPLOYMENT_TYPES),
    location: readText(body, 'location', 'Location', 140) ?? '',
    summary: readText(body, 'summary', 'Summary', 2000) ?? '',
    start_date: startDate,
    end_date: endDate,
    is_current: isCurrent,
    status: oneOf('status', 'status', STATUSES),
    sort_order: body.sortOrder === '' ? 0 : (readInteger(body, 'sortOrder', 'Sort order', -9999, 9999) ?? 0),
    ...(image !== undefined && {
      image_reference: image?.src ?? null,
      image_alt: image?.alt ?? '',
      image_focal_x: image?.focalX ?? 50,
      image_focal_y: image?.focalY ?? 50,
    }),
  };
}

function readId(value: unknown) {
  if (!isUuid(value)) throw new InputError('The selected experience is invalid.');
  return value;
}

type Row = { image_reference: string | null; image_alt: string; image_focal_x: number; image_focal_y: number };
const present = <Stored extends Row>({
  image_reference,
  image_alt,
  image_focal_x,
  image_focal_y,
  ...experience
}: Stored) => ({ ...experience, image: storedImage(image_reference, image_alt, image_focal_x, image_focal_y) });

const missing = () =>
  new RouteError(404, { error: 'This experience no longer exists. Refresh the page.', code: 'not_found' });

export const GET = adminRoute(async ({ db }) => {
  const { data, error } = await db
    .from('experiences')
    .select(COLUMNS)
    .order('sort_order')
    .order('start_date', { ascending: false });
  if (error) throw new Error(error.message);
  return { experiences: data.map(present) };
});

export const POST = adminRoute(async ({ db, userId, readBody }) => {
  const body = await readBody();
  const record = readRecord(body);
  const experiences = db.from('experiences');
  const { data, error } = await (
    body.id
      ? experiences.update(record).eq('id', readId(body.id))
      : experiences.insert({ ...record, created_by: userId })
  )
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw missing();
  revalidatePath('/experiences');
  return { ok: true, experience: present(data) };
});

export const DELETE = adminRoute(async ({ db, readBody }) => {
  const id = readId((await readBody()).id);
  const { data, error } = await db.from('experiences').delete().eq('id', id).select('id').maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw missing();
  revalidatePath('/experiences');
  return { ok: true };
});
