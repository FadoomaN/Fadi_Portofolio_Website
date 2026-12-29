import { ADMIN_ORIGIN, requestOrigin } from './hosts';
import { createServerSupabaseClient } from './supabase/server';

export async function authorizeAdmin() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: 'Your session has expired.',
      status: 401,
    } as const;
  }

  const [{ data: membership }, { data: assurance }] = await Promise.all([
    supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle(),

    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  if (!membership || assurance?.currentLevel !== 'aal2') {
    return {
      error: 'Authenticator verification is required.',
      status: 403,
    } as const;
  }

  return {
    supabase,
    user,
  } as const;
}

const SITE_ORIGINS = new Set(['https://fadialhazim.com', 'https://www.fadialhazim.com', ADMIN_ORIGIN]);

/** Refuses requests sent by other sites. The second check covers local development. */
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  return origin !== null && (SITE_ORIGINS.has(origin) || origin === requestOrigin(request));
}
