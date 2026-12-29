import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { isAdminHost, requestHostname } from '@/lib/hosts';
import { renewSession } from '@/lib/supabase/renew-session';

/** Keeps the admin session alive. Which pages each host serves is set in next.config.ts. */
export function proxy(request: NextRequest) {
  return isAdminHost(requestHostname(request)) ? renewSession(request) : NextResponse.next();
}

export const config = {
  // Pages only: API routes renew their own session, and files need neither.
  matcher: ['/((?!api/|_next/|.*\\.[^/]+$).*)'],
};
