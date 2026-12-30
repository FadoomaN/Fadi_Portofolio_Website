import { adminRoute } from '@/lib/server/admin-route';
import { cancelSchedule, readBaseVersion, readTarget, scheduleItem } from '@/lib/server/content-items';

/** Chooses when the item is published. It cannot be changed until then, unless this is cancelled. */
export const PUT = adminRoute<{ kind: string; id: string }>(async ({ db, params, readBody }) => {
  const { kind, id } = readTarget(params);
  const body = await readBody();
  return { schedule: await scheduleItem(db, kind, id, readBaseVersion(body), body.publishAt, body.announce === true) };
});

export const DELETE = adminRoute<{ kind: string; id: string }>(async ({ db, params }) => {
  const { kind, id } = readTarget(params);
  await cancelSchedule(db, kind, id);
  return { schedule: null };
});
