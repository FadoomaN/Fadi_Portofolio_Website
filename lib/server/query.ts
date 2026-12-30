/** Throws when a query failed, so that a missing row is never confused with a database problem. */
export function result<T>({ data, error }: { data: T; error: { message: string } | null }) {
  if (error) throw new Error(error.message);
  return data;
}

type Answer<Row> = { data: Row[] | null; error: { message: string } | null };

// The API answers with at most this many rows.
const PAGE = 1000;

/** Reads every row, one page after the other. The query needs a fixed order, so that no row is missed. */
export async function allRows<Row>(readPage: (first: number, last: number) => PromiseLike<Answer<Row>>) {
  const rows: Row[] = [];
  for (;;) {
    const page = result(await readPage(rows.length, rows.length + PAGE - 1)) ?? [];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}
