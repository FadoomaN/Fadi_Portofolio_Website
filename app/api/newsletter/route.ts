import { after, type NextRequest } from 'next/server';
import { requestHostname } from '@/lib/hosts';
import { verifyHuman } from '@/lib/server/form-checks';
import {
  newsletterReady,
  readSubscriber,
  requestSubscription,
  sendConfirmation,
} from '@/lib/server/newsletter-subscription';
import { failedForm, FormError, privateJson, readPublicForm } from '@/lib/server/public-form';
import { withinLimit } from '@/lib/server/request-limit';
import { createServiceSupabaseClient } from '@/lib/supabase/service';

const LIMIT = { action: 'newsletter', limit: 5, seconds: 60 * 60 };
const UNAVAILABLE = 'The newsletter is temporarily unavailable. Please try again.';

/** Asks the person to confirm by mail. The answer never says whether an address subscribes already. */
export async function POST(request: NextRequest) {
  try {
    const form = await readPublicForm(request);
    const email = readSubscriber(form);
    if (!newsletterReady()) throw new FormError('The newsletter is not configured yet.', 503);
    if (!(await withinLimit(request, LIMIT))) throw new FormError('Too many attempts. Please try again later.', 429);
    await verifyHuman(form.turnstileToken, requestHostname(request), 'newsletter');

    const token = await requestSubscription(createServiceSupabaseClient(), email);
    if (token) {
      // Sent after the answer, because the time it takes would also tell.
      after(() =>
        sendConfirmation(email, token).catch((reason) => console.error('A confirmation could not be sent', reason)),
      );
    }
    return privateJson({ ok: true });
  } catch (reason) {
    return failedForm(reason, UNAVAILABLE);
  }
}
