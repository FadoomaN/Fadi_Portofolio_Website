import { NextRequest, NextResponse } from 'next/server';
import { authorizeAdmin, sameOrigin } from '@/lib/admin-auth';
import { InputError } from '@/lib/input-error';

type Admin = Extract<Awaited<ReturnType<typeof authorizeAdmin>>, { supabase: unknown }>;
export type AdminDatabase = Admin['supabase'];
type Failure = {
  error: string;
  field?: string;
  code?: 'conflict' | 'in_history' | 'in_use' | 'invalid' | 'not_found' | 'scheduled' | 'session';
  current?: unknown;
};
type Context<Params> = {
  request: NextRequest;
  db: AdminDatabase;
  userId: string;
  params: Params;
  readBody: () => Promise<Record<string, unknown>>;
};

const MAX_BODY = 500_000;

/** An answer other than success. Everything in it is shown to or used by the editor. */
export class RouteError extends Error {
  constructor(
    readonly status: number,
    readonly failure: Failure,
  ) {
    super(failure.error);
  }
}

/** Somebody else saved since the form was loaded. Nothing was changed, and `current` is what is stored now. */
export const conflict = (current: unknown) =>
  new RouteError(409, { error: 'This was changed somewhere else since you opened it.', code: 'conflict', current });

const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

/** Wraps an admin route: checks the origin and the owner, and gives every failure the same shape. */
export function adminRoute<Params = Record<string, never>>(handle: (context: Context<Params>) => Promise<unknown>) {
  return async (request: NextRequest, { params }: { params: Promise<Params> }) => {
    if (request.method !== 'GET' && !sameOrigin(request)) return json({ error: 'Invalid request origin.' }, 403);
    try {
      const auth = await authorizeAdmin();
      if ('error' in auth) return json({ error: auth.error, code: 'session' }, auth.status);
      const context = {
        request,
        db: auth.supabase,
        userId: auth.user.id,
        params: await params,
        readBody: () => readBody(request),
      };
      const answer = await handle(context);
      return answer instanceof Response ? answer : json(answer);
    } catch (reason) {
      if (reason instanceof RouteError) return json(reason.failure, reason.status);
      if (reason instanceof InputError)
        return json({ error: reason.message, field: reason.field, code: 'invalid' }, 400);
      console.error('Admin request failed', reason);
      return json({ error: 'Something went wrong. Nothing was changed.' }, 503);
    }
  };
}

async function readBody(request: NextRequest) {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new RouteError(413, { error: 'The text is too large to save.', code: 'invalid' });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new InputError('The request is invalid.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new InputError('The request is invalid.');
  return body as Record<string, unknown>;
}
