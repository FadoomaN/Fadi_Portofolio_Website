import { InputError } from '@/lib/input-error';
import type { AdminDatabase } from './admin-route';
import { result } from './query';

const PAGE = 50;

type Activity = {
  id: number;
  at: string;
  action: 'created' | 'changed' | 'published' | 'unpublished' | 'trashed' | 'recovered' | 'deleted';
  kind: string;
  itemId: string | null;
  title: string;
};

/** What was done in the admin, newest first. `before` is the `next` of the page above. */
export async function listActivity(db: AdminDatabase, before: string | null) {
  let query = db
    .from('admin_activity')
    .select('id,at:happened_at,action,kind,itemId:item_id,title')
    .order('id', { ascending: false })
    .limit(PAGE + 1);
  if (before !== null) {
    if (!/^\d{1,15}$/.test(before)) throw new InputError('The page is invalid. Reload the list.');
    query = query.lt('id', before);
  }
  const rows = (result(await query) ?? []) as Activity[];
  const activity = rows.slice(0, PAGE);
  const hasMore = rows.length > PAGE;
  return { activity, next: hasMore ? String(activity.at(-1)?.id) : null };
}
