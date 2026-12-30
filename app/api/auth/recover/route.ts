import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import { sameOrigin } from '@/lib/admin-auth';
import { signInOrigin } from '@/lib/hosts';
import { readJsonObject } from '@/lib/http';
import { withinLimit } from '@/lib/server/request-limit';
import { atSteadyPace } from '@/lib/server/steady-pace';
import { getAdminLoginEnv, getSupabaseEnv, isAdminUsername } from '@/lib/supabase/env';
import { fetchInTime } from '@/lib/supabase/fetch-in-time';

const LIMIT = { action: 'recovery', limit: 3, seconds: 60 * 60 };

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });

  let username: unknown;
  try {
    ({ username } = await readJsonObject(request));
  } catch {
    return NextResponse.json({ error: 'Enter your username first.' }, { status: 400 });
  }

  try {
    if (!(await withinLimit(request, LIMIT))) {
      return NextResponse.json({ error: 'Too many reset requests. Try again in an hour.' }, { status: 429 });
    }
  } catch (reason) {
    console.error('Password recovery refused.', reason);
    return NextResponse.json(
      { error: 'Password recovery is unavailable right now. Check the server log.' },
      { status: 503 },
    );
  }

  const response = NextResponse.json({ ok: true });
  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createServerClient(url, publishableKey, {
    global: { fetch: fetchInTime },
    cookies: {
      getAll: () => request.cookies.getAll(),
      // The reset link only works in the browser that holds this cookie. Supabase takes it back when it
      // refuses a mail, which it never does for an unknown username, so removals are left out.
      setAll: (cookiesToSet) =>
        cookiesToSet
          .filter(({ value }) => value)
          .forEach(({ name, value, options }) => response.cookies.set(name, value, options)),
    },
  });

  // An unknown username takes the same steps for an address that cannot exist, so both get the same answer.
  const email = isAdminUsername(username) ? getAdminLoginEnv().email : 'nobody@unknown.invalid';
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${signInOrigin(request)}/api/auth/callback`,
  });
  if (error && isAdminUsername(username)) console.error('The reset email could not be sent.', error.message);
  // Sending the mail takes a moment, which must not show that the username was right.
  return atSteadyPace(startedAt, response, 3_000);
}
