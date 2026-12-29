import { NextRequest } from 'next/server';
import { beforeEach, expect, test, vi } from 'vitest';
import { DELETE as deleteExperience, POST as saveExperience } from '@/app/api/admin/experiences/route';

const { authorizeAdmin, query } = vi.hoisted(() => {
  const chain = {
    update: vi.fn(),
    insert: vi.fn(),
    delete: vi.fn(),
    eq: vi.fn(),
    select: vi.fn(),
    maybeSingle: vi.fn(),
  };
  return { authorizeAdmin: vi.fn(), query: chain };
});
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/admin-auth', () => ({
  authorizeAdmin,
  sameOrigin: (request: Request) => request.headers.get('origin') === 'https://admin.test',
}));

const id = '11111111-1111-4111-8111-111111111111';
const owner = '22222222-2222-4222-8222-222222222222';
const form = {
  id: null,
  organization: ' Lab ',
  role: 'Engineer',
  employmentType: 'full-time',
  location: '',
  summary: 'Boards',
  startDate: '2026-01-01',
  endDate: '',
  isCurrent: false,
  status: 'draft',
  sortOrder: '3',
};
const send = (handler: typeof saveExperience, body: unknown, origin = 'https://admin.test') =>
  handler(
    new NextRequest('https://admin.test/api/admin/experiences', {
      method: 'POST',
      headers: { origin },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({}) },
  );

beforeEach(() => {
  vi.resetAllMocks();
  for (const step of [query.update, query.insert, query.delete, query.eq, query.select]) step.mockReturnValue(query);
  query.maybeSingle.mockResolvedValue({ data: { id }, error: null });
  authorizeAdmin.mockResolvedValue({ supabase: { from: () => query }, user: { id: owner } });
});

test.each([
  ['saving', saveExperience],
  ['deleting', deleteExperience],
])('%s from another site is refused before the session is read', async (_, handler) => {
  expect((await send(handler, { ...form, id }, 'https://other.test')).status).toBe(403);
  expect(authorizeAdmin).not.toHaveBeenCalled();
});

test('a new experience belongs to the owner', async () => {
  const response = await send(saveExperience, form);
  expect(await response.json()).toEqual({ ok: true, experience: { id, image: null } });
  expect(query.insert).toHaveBeenCalledWith({
    organization: 'Lab',
    role: 'Engineer',
    employment_type: 'full-time',
    location: '',
    summary: 'Boards',
    start_date: '2026-01-01',
    end_date: null,
    is_current: false,
    status: 'draft',
    sort_order: 3,
    created_by: owner,
  });
});

test('an image is stored with its focal point, and cleared with null', async () => {
  await send(saveExperience, { ...form, id, image: { src: '/lab.jpg', alt: 'The lab', focalX: 20, focalY: 80 } });
  expect(query.update).toHaveBeenLastCalledWith(
    expect.objectContaining({
      image_reference: '/lab.jpg',
      image_alt: 'The lab',
      image_focal_x: 20,
      image_focal_y: 80,
    }),
  );
  await send(saveExperience, { ...form, id, image: null });
  expect(query.update).toHaveBeenLastCalledWith(expect.objectContaining({ image_reference: null, image_alt: '' }));
});

test('an empty sort order counts as 0', async () => {
  await send(saveExperience, { ...form, sortOrder: '' });
  expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ sort_order: 0 }));
});

test('a current experience has no end date', async () => {
  await send(saveExperience, { ...form, id, isCurrent: true, endDate: '2025-01-01' });
  expect(query.update).toHaveBeenCalledWith(expect.objectContaining({ end_date: null, is_current: true }));
  expect(query.eq).toHaveBeenCalledWith('id', id);
});

test.each([
  ['no organization', { organization: ' ' }, 'Organization is required.'],
  ['a missing start date', { startDate: '' }, 'Start date is required.'],
  ['an impossible date', { startDate: '2026-02-31' }, 'Start date must be a valid date.'],
  ['an end before the start', { endDate: '2025-01-01' }, 'The end date cannot be before the start date.'],
  ['an unknown type', { employmentType: 'hobby' }, 'Choose a valid type.'],
  ['an unknown status', { status: 'live' }, 'Choose a valid status.'],
  ['a long summary', { summary: 'a'.repeat(2001) }, 'Summary can be up to 2,000 characters.'],
  ['a bad id', { id: 'x' }, 'The selected experience is invalid.'],
])('refuses %s', async (_, change, error) => {
  const response = await send(saveExperience, { ...form, ...change });
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error });
  expect(query.maybeSingle).not.toHaveBeenCalled();
});

test.each([
  ['saving', saveExperience],
  ['deleting', deleteExperience],
])('%s an experience that is gone is a failure', async (_, handler) => {
  query.maybeSingle.mockResolvedValue({ data: null, error: null });
  expect((await send(handler, { ...form, id })).status).toBe(404);
});
