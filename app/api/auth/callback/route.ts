import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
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
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return error ? redirectTo('/login?recovery=invalid') : response;
}
