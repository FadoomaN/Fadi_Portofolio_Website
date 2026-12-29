import { adminRoute } from '@/lib/server/admin-route';
import { listItems } from '@/lib/server/content-items';

export const GET = adminRoute(async ({ request, db }) => {
  const { searchParams } = request.nextUrl;
  return {
    items: await listItems(db, {
      kind: searchParams.get('kind'),
      state: searchParams.get('state'),
      query: searchParams.get('q') ?? '',
    }),
  };
});
