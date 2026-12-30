import type { NextRequest } from 'next/server';
import { confirmSubscription } from '@/lib/server/newsletter-subscription';
import { failedForm, privateJson, readPublicForm } from '@/lib/server/public-form';
import { createServiceSupabaseClient } from '@/lib/supabase/service';

/** Sent by a button on the page, because mail programs open every link in a mail to check it. */
export async function POST(request: NextRequest) {
  try {
    const { token } = await readPublicForm(request);
    await confirmSubscription(createServiceSupabaseClient(), token);
    return privateJson({ ok: true });
  } catch (reason) {
    return failedForm(reason, 'Your subscription could not be confirmed. Please try again.');
  }
}
