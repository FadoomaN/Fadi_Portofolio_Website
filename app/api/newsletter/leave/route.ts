import type { NextRequest } from 'next/server';
import { endSubscription } from '@/lib/server/newsletter-subscription';
import { failedForm, privateJson } from '@/lib/server/public-form';
import { createServiceSupabaseClient } from '@/lib/supabase/service';

/**
 * Used by the page and by the button that mail programs show. Those send it from their own servers, so the
 * origin is not checked. Only the reader's own mails have the token.
 */
export async function POST(request: NextRequest) {
  try {
    await endSubscription(createServiceSupabaseClient(), request.nextUrl.searchParams.get('token'));
    return privateJson({ ok: true });
  } catch (reason) {
    return failedForm(reason, 'You could not be removed. Please try again.');
  }
}
