import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseEnv } from '@/lib/supabase/env';
import { fetchInTime } from '@/lib/supabase/fetch-in-time';

export async function POST(request: NextRequest) {
  const { url, publishableKey } = getSupabaseEnv();
  // Relative, because request.url holds the server's own address behind a reverse proxy.
  const response = new NextResponse(null, { status: 303, headers: { Location: '/login' } });
  const supabase = createServerClient(url, publishableKey, {
    global: { fetch: fetchInTime },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  await supabase.auth.signOut();
  return response;
}
