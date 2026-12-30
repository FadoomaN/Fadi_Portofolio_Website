import type { NextRequest } from 'next/server';
import { requestHostname } from '@/lib/hosts';
import {
  deliverMessage,
  readContactMessage,
  requireContactService,
  reserveMessage,
} from '@/lib/server/contact-message';
import { verifyHuman } from '@/lib/server/form-checks';
import {
  failedForm,
  FormError,
  privateJson,
  readPublicForm,
  readVisitor,
  rememberVisitor,
} from '@/lib/server/public-form';
import { withinLimit } from '@/lib/server/request-limit';
import { createServiceSupabaseClient } from '@/lib/supabase/service';

const COOKIE = 'portfolio-contact-visitor';
// Several visitors can share one address, so this allows more than one browser may send.
const ADDRESS_LIMIT = { action: 'contact', limit: 10, seconds: 60 * 60 };
const UNAVAILABLE = 'The contact service is temporarily unavailable. Please try again.';

export async function POST(request: NextRequest) {
  try {
    const form = await readPublicForm(request);
    const contact = readContactMessage(form);
    requireContactService();
    if (!(await withinLimit(request, ADDRESS_LIMIT)))
      throw new FormError('Too many messages. Please try again later.', 429);
    await verifyHuman(form.turnstileToken, requestHostname(request), 'contact');

    const db = createServiceSupabaseClient();
    const visitor = readVisitor(request, COOKIE);
    await reserveMessage(db, visitor);

    // The attempt is counted now, so a retry must be recognised also when the delivery fails.
    const response = await deliverMessage(db, contact).then(
      () => privateJson({ ok: true }),
      (reason) => failedForm(reason, UNAVAILABLE),
    );
    return rememberVisitor(request, response, COOKIE, visitor);
  } catch (reason) {
    return failedForm(reason, UNAVAILABLE);
  }
}
