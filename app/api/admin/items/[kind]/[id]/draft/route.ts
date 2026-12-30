import { adminRoute } from '@/lib/server/admin-route';
import { callForItem, readBaseVersion, readTarget } from '@/lib/server/content-items';
import { readSnapshot } from '@/lib/server/content-snapshot';

type Saved = { version: number; updated_at: string };

export const PUT = adminRoute<{ kind: string; id: string }>(async ({ db, params, readBody }) => {
  const { kind, id } = readTarget(params);
  const body = await readBody();
  const item = await callForItem<Saved>(db, kind, id, 'save_content_draft', {
    p_base_version: readBaseVersion(body),
    p_snapshot: readSnapshot(kind, body.snapshot),
  });
  return { version: item.version, savedAt: item.updated_at };
});

export const DELETE = adminRoute<{ kind: string; id: string }>(async ({ db, params, readBody }) => {
  const { kind, id } = readTarget(params);
  const item = await callForItem<Saved>(db, kind, id, 'discard_content_draft', {
    p_base_version: readBaseVersion(await readBody()),
  });
  return { version: item.version };
});
