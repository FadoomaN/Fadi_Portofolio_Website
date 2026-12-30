import { InputError } from '@/lib/input-error';
import { adminRoute, RouteError } from '@/lib/server/admin-route';
import { addMedia, listMedia } from '@/lib/server/media-library';

const MAX_REQUEST = 9 * 1024 * 1024;

export const GET = adminRoute(async ({ db, request }) => ({
  items: await listMedia(db, request.nextUrl.searchParams.get('q') ?? ''),
}));

export const POST = adminRoute(async ({ db, request, userId }) => {
  if (Number(request.headers.get('content-length')) > MAX_REQUEST) {
    throw new RouteError(413, { error: 'Images must be 8 MB or smaller.', field: 'file', code: 'invalid' });
  }
  const form = await request.formData().catch(() => {
    throw new InputError('The upload is invalid.');
  });
  const asset = await addMedia(db, userId, form.get('file'));
  return { ...asset, url: asset.src };
});
