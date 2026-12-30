import { InputError } from '@/lib/input-error';
import { isUuid } from '@/lib/uuid';
import { conflict, RouteError, type AdminDatabase } from './admin-route';
import { readDate, readInteger, readText } from './form-fields';
import { readImageInput, storedImage } from './image-input';
import { result } from './query';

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
    // The order has a screen of its own, so a save without the field keeps the stored one.
    sort_order: body.sortOrder === '' ? 0 : readInteger(body, 'sortOrder', 'Sort order', -9999, 9999),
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

export async function listExperiences(db: AdminDatabase) {
  const rows = result(
    await db.from('experiences').select(COLUMNS).order('sort_order').order('start_date', { ascending: false }),
  );
  return (rows ?? []).map(present);
}

/** The place of a new experience: before all others, or by its date as long as the owner has not sorted them. */
async function firstPlace(db: AdminDatabase) {
  const places = (await listExperiences(db)).map(({ sort_order }) => sort_order as number);
  const isSorted = places.some((place) => place !== 0);
  return isSorted ? Math.min(...places) - 1 : 0;
}

/** Changes the experience with the ID in the form, or adds one when it has none. */
export async function saveExperience(db: AdminDatabase, userId: string, body: Body) {
  const record = readRecord(body);
  const experiences = db.from('experiences');
  const written = body.id
    ? experiences.update(record).eq('id', readId(body.id))
    : experiences.insert({ ...record, sort_order: record.sort_order ?? (await firstPlace(db)), created_by: userId });
  const saved = result(await written.select(COLUMNS).maybeSingle());
  if (!saved) throw missing();
  return present(saved);
}

export async function deleteExperience(db: AdminDatabase, body: Body) {
  const deleted = result(await db.from('experiences').delete().eq('id', readId(body.id)).select('id').maybeSingle());
  if (!deleted) throw missing();
}

/** Sets the order that visitors see. The list must hold every experience once. */
export async function sortExperiences(db: AdminDatabase, { ids }: Body) {
  const current = await listExperiences(db);
  const chosen = new Set(Array.isArray(ids) ? ids : []);
  const isComplete = chosen.size === current.length && current.every(({ id }) => chosen.has(id));
  if (!isComplete) throw conflict(current);
  result(await db.rpc('sort_experiences', { p_ids: [...chosen] }));
  return listExperiences(db);
}
