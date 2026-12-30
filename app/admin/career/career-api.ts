import { adminRequest } from '../admin-request';
import type { ImageValue } from '../components/image-field';

export type Experience = {
  id: string;
  organization: string;
  role: string;
  employment_type: string;
  location: string;
  summary: string;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  status: string;
  image: ImageValue | null;
  updated_at: string;
};

export const STATES = [
  ['draft', 'Draft'],
  ['published', 'Public'],
  ['archived', 'Archived'],
] as const;
export const formOf = (record: Experience | null) => ({
  organization: record?.organization ?? '',
  role: record?.role ?? '',
  employmentType: record?.employment_type ?? 'full-time',
  location: record?.location ?? '',
  summary: record?.summary ?? '',
  startDate: record?.start_date ?? '',
  endDate: record?.end_date ?? '',
  isCurrent: record?.is_current ?? false,
  status: record?.status ?? 'draft',
  image: record?.image ?? null,
});
export type ExperienceForm = ReturnType<typeof formOf>;

export function periodOf({ start_date: start, end_date: end, is_current: isCurrent }: Experience) {
  return `${start.slice(0, 4)} – ${isCurrent ? 'now' : (end?.slice(0, 4) ?? '?')}`;
}

export const EXPERIENCES = '/api/admin/experiences';

export async function saveExperience(id: string | null, form: ExperienceForm) {
  const { experience } = await adminRequest<{ experience: Experience }>(EXPERIENCES, 'Your changes were not saved.', {
    body: { ...form, id },
    expects: 'experience',
  });
  return experience;
}

export const deleteExperience = (id: string) =>
  adminRequest(EXPERIENCES, 'The entry was not deleted.', { method: 'DELETE', body: { id } });

/** Takes every entry once, in the order that visitors see. */
export async function orderExperiences(ids: string[]) {
  const { experiences } = await adminRequest<{ experiences: Experience[] }>(EXPERIENCES, 'The order was not saved.', {
    method: 'PUT',
    body: { ids },
    expects: 'experiences',
  });
  return experiences;
}
