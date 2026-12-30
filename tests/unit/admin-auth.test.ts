import { beforeEach, describe, expect, test, vi } from 'vitest';

const { createServerSupabaseClient } = vi.hoisted(() => ({
  createServerSupabaseClient: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient }));

import { authorizeAdmin } from '@/lib/admin-auth';

const user = { id: '11111111-1111-4111-8111-111111111111' };

function setup({
  currentLevel = 'aal2',
  membership = { user_id: user.id },
  signedInUser = user,
}: {
  currentLevel?: string;
  membership?: { user_id: string } | null;
  signedInUser?: typeof user | null;
} = {}) {
  const membershipQuery = {
    select: vi.fn(),
    eq: vi.fn(),
    maybeSingle: vi.fn().mockResolvedValue({ data: membership }),
  };
  membershipQuery.select.mockReturnValue(membershipQuery);
  membershipQuery.eq.mockReturnValue(membershipQuery);

  const supabase = {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: signedInUser } }),
      mfa: {
        getAuthenticatorAssuranceLevel: vi.fn().mockResolvedValue({ data: { currentLevel } }),
      },
    },
    from: vi.fn().mockReturnValue(membershipQuery),
  };
  createServerSupabaseClient.mockResolvedValue(supabase);
  return { supabase, membershipQuery };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('authorizeAdmin', () => {
  test('rejects a signed-out caller before checking admin access', async () => {
    const { supabase } = setup({ signedInUser: null });

    await expect(authorizeAdmin()).resolves.toEqual({
      error: 'Your session has expired.',
      status: 401,
    });
    expect(supabase.from).not.toHaveBeenCalled();
    expect(supabase.auth.mfa.getAuthenticatorAssuranceLevel).not.toHaveBeenCalled();
  });

  test('rejects a signed-in caller without admin membership', async () => {
    const { supabase, membershipQuery } = setup({ membership: null });

    await expect(authorizeAdmin()).resolves.toEqual({
      error: 'Authenticator verification is required.',
      status: 403,
    });
    expect(supabase.from).toHaveBeenCalledWith('admin_users');
    expect(membershipQuery.eq).toHaveBeenCalledWith('user_id', user.id);
  });

  test('rejects an admin session that has not passed MFA', async () => {
    setup({ currentLevel: 'aal1' });

    await expect(authorizeAdmin()).resolves.toEqual({
      error: 'Authenticator verification is required.',
      status: 403,
    });
  });

  test('returns the Supabase client and user only for a member with aal2', async () => {
    const { supabase, membershipQuery } = setup();

    await expect(authorizeAdmin()).resolves.toEqual({ supabase, user });
    expect(membershipQuery.eq).toHaveBeenCalledWith('user_id', user.id);
  });
});
