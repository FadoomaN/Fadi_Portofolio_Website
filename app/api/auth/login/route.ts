import { createServerClient } from '@supabase/ssr';
import { after, NextRequest, NextResponse } from 'next/server';
import { sameOrigin } from '@/lib/admin-auth';
import { readJsonObject } from '@/lib/http';
import { clearLimit, withinLimit } from '@/lib/server/request-limit';
import { recordSignIn } from '@/lib/server/sign-ins';
import { atSteadyPace } from '@/lib/server/steady-pace';
import { getAdminLoginEnv, getSupabaseEnv, isAdminUsername } from '@/lib/supabase/env';
import { fetchInTime } from '@/lib/supabase/fetch-in-time';

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });
const LIMIT = { action: 'sign_in', limit: 10, seconds: 15 * 60 };
const GENERIC_ERROR = 'Incorrect username or password.';

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  if (!sameOrigin(request)) return refuse('Invalid request origin.', 403);

  let body: Record<string, unknown>;
  try {
    body = await readJsonObject(request);
  } catch {
    return refuse(GENERIC_ERROR, 400);
  }

  try {
    if (!(await withinLimit(request, LIMIT))) {
      return refuse('Too many attempts. Wait 15 minutes, then try again.', 429);
    }
  } catch (reason) {
    console.error('Sign-in refused.', reason);
    return refuse('Sign-in is unavailable right now. Check the server log.', 503);
  }

  const password = typeof body.password === 'string' ? body.password : '';
  if (!password || !isAdminUsername(body.username)) {
    return atSteadyPace(startedAt, refuse(GENERIC_ERROR, 401));
  }

  const response = NextResponse.json({ ok: true, next: '/authenticator' });
  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createServerClient(url, publishableKey, {
    global: { fetch: fetchInTime },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) =>
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options)),
    },
  });

  // The username stands for an account whose email address never reaches the browser.
  const { data, error } = await supabase.auth.signInWithPassword({ email: getAdminLoginEnv().email, password });
  if (error || !data.user) return atSteadyPace(startedAt, refuse(GENERIC_ERROR, 401));

  const { data: membership } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', data.user.id)
    .maybeSingle();
  if (!membership) {
    await supabase.auth.signOut();
    return atSteadyPace(startedAt, refuse(GENERIC_ERROR, 401));
  }

  await clearLimit(request, LIMIT);
  after(async () => {
    const { data: token } = await supabase.auth.getClaims(data.session.access_token);
    await recordSignIn(request.headers, token?.claims.session_id, false);
  });
  // Every correct password continues to the authenticator.
  return response;
}
