import { isUuid } from '@/lib/uuid';
import { conflict, RouteError, type AdminDatabase } from './admin-route';
import { readUpdatedAt } from './form-fields';
import { result } from './query';

/** Rows that only the owner uses, such as notes. `gone` is the answer when one no longer exists. */
type OwnRows = { table: string; columns: string; gone: string };

const ALREADY_EXISTS = '23505';

const notFound = ({ gone }: OwnRows) => new RouteError(404, { error: gone, code: 'not_found' });

function requireId(rows: OwnRows, id: string) {
  if (!isUuid(id)) throw notFound(rows);
}

async function findOwnRow<Row>(db: AdminDatabase, { table, columns }: OwnRows, id: string) {
  return result(await db.from(table).select(columns).eq('id', id).maybeSingle()) as Row | null;
}

export async function loadOwnRow<Row>(db: AdminDatabase, rows: OwnRows, id: string) {
  requireId(rows, id);
  const row = await findOwnRow<Row>(db, rows, id);
  if (!row) throw notFound(rows);
  return row;
}

/** A new row has no `updatedAt`. Its ID comes from the browser, so sending it twice adds it once. */
export async function saveOwnRow<Row>(
  db: AdminDatabase,
  rows: OwnRows,
  id: string,
  values: Record<string, unknown>,
  body: Record<string, unknown>,
) {
  requireId(rows, id);
  const table = db.from(rows.table);
  const saving =
    body.updatedAt === null
      ? table.insert({ id, ...values })
      : table.update(values).eq('id', id).eq('updated_at', readUpdatedAt(body));
  const { data, error } = await saving.select(rows.columns).maybeSingle();
  if (error && error.code !== ALREADY_EXISTS) throw new Error(error.message);
  if (data) return data as Row;

  // Nothing was saved, so it was changed or deleted since the owner opened it.
  throw conflict(await loadOwnRow<Row>(db, rows, id));
}

export async function deleteOwnRow(db: AdminDatabase, rows: OwnRows, id: string) {
  requireId(rows, id);
  result(await db.from(rows.table).delete().eq('id', id));
}
