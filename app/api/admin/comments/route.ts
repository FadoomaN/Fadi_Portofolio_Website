import { InputError } from '@/lib/input-error';
import { adminRoute } from '@/lib/server/admin-route';
import { COMMENT_COLUMNS, listComments, presentComment } from '@/lib/server/comments';
import { readIds } from '@/lib/server/form-fields';
import { result } from '@/lib/server/query';

export const GET = adminRoute(({ request, db }) => {
  const { searchParams } = request.nextUrl;
  return listComments(db, searchParams.get('state'), searchParams.get('before'));
});

const STATUS = { published: 'published', hidden: 'rejected' };

/** Shows or hides comments, and marks them as seen or new. */
export const PATCH = adminRoute(async ({ db, readBody }) => {
  const body = await readBody();
  const ids = readIds(body, 'comments');
  const { state, seen } = body;
  if (state === undefined && seen === undefined) throw new InputError('Nothing to change.');
  if (state !== undefined && state !== 'published' && state !== 'hidden')
    throw new InputError('Choose a valid state.', 'state');
  if (seen !== undefined && typeof seen !== 'boolean') throw new InputError('Choose seen or new.', 'seen');
  const rows = result(
    await db
      .from('entry_comments')
      .update({
        ...(state !== undefined && { status: STATUS[state] }),
        ...(seen !== undefined && { seen_at: seen ? new Date().toISOString() : null }),
      })
      .in('id', ids)
      .select(COMMENT_COLUMNS),
  );
  return { comments: (rows ?? []).map(presentComment) };
});

/** Deletes comments with the replies to them. It cannot be undone. */
export const DELETE = adminRoute(async ({ db, readBody }) => {
  result(
    await db
      .from('entry_comments')
      .delete()
      .in('id', readIds(await readBody(), 'comments')),
  );
  return { ok: true };
});
