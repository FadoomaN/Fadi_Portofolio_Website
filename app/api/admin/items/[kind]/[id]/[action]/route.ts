import { adminRoute, RouteError, type AdminDatabase } from '@/lib/server/admin-route';
import { callForItem, publishItem, readBaseVersion, readTarget, refreshPublicPages } from '@/lib/server/content-items';
import { readSnapshot, type ContentKind } from '@/lib/server/content-snapshot';
import { publicPathOf } from '@/lib/server/public-path';

type Call = { db: AdminDatabase; kind: ContentKind; id: string; body: Record<string, unknown> };
type Item = { version: number; trashed_at: string | null };

const change = ({ db, kind, id, body }: Call, name: string) =>
  callForItem<Item>(db, kind, id, name, { p_base_version: readBaseVersion(body) });

async function publish({ db, kind, id, body }: Call) {
  const published = await publishItem(db, kind, id, readBaseVersion(body), body.announce === true);
  // The page is public by now, so a missing address must not look like a failed publication.
  const publicPath = await publicPathOf(db, kind, id).catch(() => undefined);
  return { ...published, publicPath };
}

const ACTIONS: Record<string, (call: Call) => Promise<unknown>> = {
  publish,
  unpublish: async (call) => ({ version: (await change(call, 'unpublish_content')).version, state: 'archived' }),
  trash: async (call) => {
    const { version, trashed_at: trashedAt } = await change(call, 'trash_content');
    return { version, trashedAt };
  },
  recover: async (call) => {
    const { version, trashed_at: trashedAt } = await change(call, 'recover_content');
    return { version, trashedAt };
  },
  'set-aside': async ({ db, kind, id, body }) => ({
    id: await callForItem<string>(db, kind, id, 'set_content_aside', { p_snapshot: readSnapshot(kind, body.snapshot) }),
  }),
};

export const POST = adminRoute<{ kind: string; id: string; action: string }>(async ({ db, params, readBody }) => {
  const { kind, id } = readTarget(params);
  const action = Object.hasOwn(ACTIONS, params.action) ? ACTIONS[params.action] : undefined;
  if (!action) throw new RouteError(404, { error: 'Unknown action.', code: 'not_found' });
  const answer = await action({ db, kind, id, body: await readBody() });
  refreshPublicPages(kind);
  return answer;
});
