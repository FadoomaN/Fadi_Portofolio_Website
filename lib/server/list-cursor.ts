import { InputError } from '@/lib/input-error';
import { isUuid } from '@/lib/uuid';
import { FormError } from './public-form';

/** Lists that are read newest first, one page at a time. The last row shown says where the next page starts. */
type Row = { id: string; created_at: string };

const CURSOR = /^(\d{4}-\d\d-\d\dT[\d:.]+(?:Z|[+-]\d\d:\d\d))_([0-9a-f-]{36})$/;
export const INVALID_PAGE = new InputError('The page is invalid. Reload the list.');

/** For lists in the admin: the filter for rows after `before`, which is the `next` of the page above. */
export function olderThan(before: string) {
  const [, createdAt, id] = CURSOR.exec(before) ?? [];
  if (!isUuid(id)) throw INVALID_PAGE;
  return `created_at.lt."${createdAt}",and(created_at.eq."${createdAt}",id.lt.${id})`;
}

/** Splits rows that were read with one more than the page holds. */
export function splitPage<Item extends Row>(rows: Item[], size: number) {
  const page = rows.slice(0, size);
  const last = page.at(-1);
  return { page, next: rows.length > size && last ? `${last.created_at}_${last.id}` : null };
}

/** For lists on the website: the last one that the reader already sees, when there are more to show. */
export function readPublicCursor(params: URLSearchParams) {
  const before = params.get('before');
  const beforeId = params.get('beforeId');
  if (before === null) return { p_before: null, p_before_id: null };
  if (Number.isNaN(Date.parse(before)) || !isUuid(beforeId)) throw new FormError('Invalid page of the list.', 400);
  return { p_before: before, p_before_id: beforeId };
}
