import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import { localPath } from '@/lib/hosts';
import { getSupabaseEnv } from '@/lib/supabase/env';

/** Relative, because request.url holds the server's own address behind a reverse proxy. */
const redirectTo = (path: string) => new NextResponse(null, { status: 307, headers: { Location: path } });

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const response = redirectTo(localPath(request.nextUrl.searchParams.get('next')));

  if (!code) {
    return redirectTo('/login?recovery=invalid');
  }

  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return redirectTo('/login?recovery=invalid');
  }

  return response;
}
