import { adminRoute } from '@/lib/server/admin-route';
import { exportContent } from '@/lib/server/export';

/** One file with all content, to keep outside the site. */
export const GET = adminRoute(async ({ db }) => {
  const content = await exportContent(db);
  return new Response(JSON.stringify(content, null, 1), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="fadialhazim-${content.exportedAt.slice(0, 10)}.json"`,
      'Cache-Control': 'private, no-store',
    },
  });
});
