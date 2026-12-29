/** Throws when a query failed, so that a missing row is never confused with a database problem. */
export function result<T>({ data, error }: { data: T; error: { message: string } | null }) {
  if (error) throw new Error(error.message);
  return data;
}
