import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { contentSecurityPolicy } from '@/lib/content-security-policy';
import { isAdminHost, requestHostname } from '@/lib/hosts';
import { getSupabaseEnv } from '@/lib/supabase/env';
import { renewSession } from '@/lib/supabase/renew-session';

/**
 * Sets the content security policy and keeps the admin session alive. Which
 * pages each host serves is set in next.config.ts.
 */
export async function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(nonce, getSupabaseEnv().url, process.env.NODE_ENV === 'development');

  // Next.js reads the policy from the request and puts the nonce on its own scripts.
  request.headers.set('x-nonce', nonce);
  request.headers.set('Content-Security-Policy', policy);
  const response = isAdminHost(requestHostname(request)) ? await renewSession(request) : NextResponse.next({ request });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

export const config = {
  // Pages only: API routes renew their own session, and files need neither.
  matcher: ['/((?!api/|_next/|.*\\.[^/]+$).*)'],
};
