import type { createBrowserSupabaseClient } from '@/lib/supabase/browser';

export type Supabase = ReturnType<typeof createBrowserSupabaseClient>;
export type Factor = { id: string; friendly_name?: string; created_at: string };
export type Account = { email: string; isVerified: boolean; factors: Factor[] };

export async function loadAccount(supabase: Supabase): Promise<Account> {
  const [user, factors, level] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.mfa.listFactors(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  const error = user.error ?? factors.error ?? level.error;
  if (error) throw error;
  return {
    email: user.data.user?.email ?? '',
    isVerified: level.data?.currentLevel === 'aal2',
    factors: factors.data?.totp ?? [],
  };
}
