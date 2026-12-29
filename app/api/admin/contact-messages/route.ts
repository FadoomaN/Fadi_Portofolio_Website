import { InputError } from '@/lib/input-error';
import { adminRoute, RouteError } from '@/lib/server/admin-route';
import { isUuid } from '@/lib/server/project-input';
import { result } from '@/lib/server/query';

const COLUMNS = 'id,name,email,subject,message,status,created_at,read_at';
const SEARCHED = ['name', 'email', 'subject', 'message'];

function readId(value: unknown) {
  if (!isUuid(value)) throw new InputError('Choose a message.');
  return value;
}

/** A search text as a quoted PostgREST value, in which every character stands for itself. */
function pattern(text: string) {
  const literal = text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
  return `"${literal.replace(/[\\"]/g, '\\$&')}"`;
}

export const GET = adminRoute(async ({ request, db }) => {
  const { searchParams } = request.nextUrl;
  const archived = searchParams.get('state') === 'archived';
  const text = (searchParams.get('q') ?? '').trim().slice(0, 100);
  let query = db.from('contact_messages').select(COLUMNS).order('created_at', { ascending: false });
  query = archived ? query.eq('status', 'archived') : query.neq('status', 'archived');
  if (text) query = query.or(SEARCHED.map((column) => `${column}.imatch.${pattern(text)}`).join());
  return { messages: result(await query) ?? [] };
});

const READ_AT: Record<string, () => { read_at?: string | null }> = {
  new: () => ({ read_at: null }),
  read: () => ({ read_at: new Date().toISOString() }),
  archived: () => ({}),
};

export const PATCH = adminRoute(async ({ db, readBody }) => {
  const { id, status } = await readBody();
  if (typeof status !== 'string' || !Object.hasOwn(READ_AT, status))
    throw new InputError('Choose a valid status.', 'status');
  const message = result(
    await db
      .from('contact_messages')
      .update({ status, ...READ_AT[status]() })
      .eq('id', readId(id))
      .select(COLUMNS)
      .maybeSingle(),
  );
  if (!message)
    throw new RouteError(404, { error: 'This message no longer exists. Refresh the list.', code: 'not_found' });
  return { message };
});

export const DELETE = adminRoute(async ({ request, db }) => {
  result(
    await db
      .from('contact_messages')
      .delete()
      .eq('id', readId(request.nextUrl.searchParams.get('id'))),
  );
  return { ok: true };
});
