import { NextRequest } from 'next/server';
import { beforeEach, expect, test, vi } from 'vitest';
import { POST as saveDevLog } from '@/app/api/admin/project-devlogs/route';
import { POST as saveProject } from '@/app/api/admin/projects/route';

const { authorizeAdmin, rpc } = vi.hoisted(() => ({ authorizeAdmin: vi.fn(), rpc: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/admin-auth', () => ({
  authorizeAdmin,
  sameOrigin: (request: Request) => request.headers.get('origin') === 'https://admin.test',
}));

const id = '11111111-1111-4111-8111-111111111111';
const post = (body: unknown, origin = 'https://admin.test') => new NextRequest('https://admin.test/api', {
  method: 'POST', headers: { origin }, body: JSON.stringify(body),
});

beforeEach(() => {
  vi.resetAllMocks();
  authorizeAdmin.mockResolvedValue({ supabase: { rpc }, user: { id } });
});

test('a project is saved with one database call', async () => {
  rpc.mockResolvedValue({ data: { id, slug: 'robot' }, error: null });
  const response = await saveProject(post({ id, title: 'Robot', blocks: [] }));
  expect([response.status, await response.json()]).toEqual([200, { ok: true, project: { id, slug: 'robot' } }]);
  expect(rpc).toHaveBeenCalledOnce();
  expect(rpc).toHaveBeenCalledWith('save_project', { p_id: id, p_fields: expect.objectContaining({ title: 'Robot' }), p_blocks: [] });
});

test('a dev log is saved with one database call', async () => {
  rpc.mockResolvedValue({ data: { id, blocks: [] }, error: null });
  const response = await saveDevLog(post({ projectId: id, title: 'First run', slug: 'first-run' }));
  expect([response.status, await response.json()]).toEqual([200, { ok: true, entry: { id, blocks: [] } }]);
  expect(rpc).toHaveBeenCalledWith('save_project_dev_log', expect.objectContaining({ p_id: null, p_project_id: id, p_blocks: null }));
});

test.each([
  ['22023', 400, 'Publishing requires'],
  ['23505', 409, 'already in use'],
  ['P0002', 404, 'no longer exists'],
  ['XX000', 503, 'Nothing was changed'],
])('database error %s becomes a %i with a useful message', async (code, status, message) => {
  rpc.mockResolvedValue({ data: null, error: { code, message: 'internal detail' } });
  const response = await saveProject(post({ id, title: 'Robot' }));
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ error: expect.stringContaining(message) });
});

test.each([['project', saveProject], ['dev log', saveDevLog]])('a %s from another origin, a signed-out caller or invalid data is not saved', async (_, save) => {
  expect((await save(post({ id }, 'https://other.test'))).status).toBe(403);
  expect((await save(post([]))).status).toBe(400);
  authorizeAdmin.mockResolvedValue({ error: 'Your session has expired.', status: 401 });
  expect((await save(post({ id }))).status).toBe(401);
  expect(rpc).not.toHaveBeenCalled();
});
