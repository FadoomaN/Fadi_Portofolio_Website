import type { NextRequest } from 'next/server';
import { failedForm, forgetVisitor, privateJson, readPublicForm } from '@/lib/server/public-form';

/** Removes the cookies that this site gave the visitor. A script on the page cannot reach them. */
export async function POST(request: NextRequest) {
  try {
    await readPublicForm(request);
    return forgetVisitor(privateJson({ ok: true }));
  } catch (reason) {
    return failedForm(reason, 'The cookies could not be removed. Please try again.');
  }
}
