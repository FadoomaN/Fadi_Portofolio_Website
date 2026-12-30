import { createServerClient } from '@supabase/ssr';
import { after, NextRequest, NextResponse } from 'next/server';
import { recordSignIn } from '@/lib/server/sign-ins';
import { getSupabaseEnv } from '@/lib/supabase/env';
import { fetchInTime } from '@/lib/supabase/fetch-in-time';

/** Relative, because request.url holds the server's own address behind a reverse proxy. */
const redirectTo = (path: string) => new NextResponse(null, { status: 307, headers: { Location: path } });

/** Opened from the password reset email. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  if (!code) return redirectTo('/login?recovery=invalid');

  const response = redirectTo('/reset-password');
  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createServerClient(url, publishableKey, {
    global: { fetch: fetchInTime },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) =>
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options)),
    },
  });
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return redirectTo('/login?recovery=invalid');

  after(async () => {
    const { data: token } = await supabase.auth.getClaims(data.session.access_token);
    await recordSignIn(request.headers, token?.claims.session_id, false);
  });
  return response;
}
