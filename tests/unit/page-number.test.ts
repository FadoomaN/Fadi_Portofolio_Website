import { beforeEach, describe, expect, test, vi } from 'vitest';
import { validPage } from '@/lib/page-number';
import { loadProjectEntries } from '@/lib/project-entries';
import { loadPublicUpdates } from '@/lib/public-updates';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient: async () => ({ rpc }) }));

beforeEach(() => {
  rpc.mockReset();
  rpc.mockResolvedValue({ data: { entries: [], updates: [], total: 0 }, error: null });
});

describe('a page number from the address bar', () => {
  test.each(['1', '2', 1000])('is used when it is one: %s', (page) => {
    expect(validPage(page)).toBe(Number(page));
  });

  test.each([undefined, '', '0', -1, 1.5, 1001, 'x', NaN, Infinity, ['1', '2']])(
    'leads to the first page otherwise: %s',
    (page) => {
      expect(validPage(page)).toBe(1);
    },
  );

  test('is checked before the database is asked', async () => {
    expect(await loadProjectEntries('id', { page: -3 })).toMatchObject({ page: 1, pages: 1 });
    await loadPublicUpdates({ page: 1e12, limit: -1 });
    expect(rpc).toHaveBeenNthCalledWith(1, 'project_entries', expect.objectContaining({ p_page: 1 }));
    expect(rpc).toHaveBeenNthCalledWith(2, 'public_updates', expect.objectContaining({ p_page: 1, p_limit: 1 }));
  });
});
