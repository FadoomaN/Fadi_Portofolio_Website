import pg from 'pg';

export type Caller = {
  role: 'anon' | 'authenticated' | 'service_role';
  userId?: string;
  /** Authenticator assurance level: aal2 means the session passed MFA. */
  aal?: 'aal1' | 'aal2';
};

export const ADMIN_ID = '99999999-9999-4999-8999-999999999999';
export const ADMIN: Caller = { role: 'authenticated', userId: ADMIN_ID, aal: 'aal2' };
export const ADMIN_WITHOUT_MFA: Caller = { ...ADMIN, aal: 'aal1' };
export const OTHER_USER: Caller = { ...ADMIN, userId: '88888888-8888-4888-8888-888888888888' };
export const VISITOR: Caller = { role: 'anon' };

export async function connect() {
  const client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await client.connect();
  return client;
}

/** Adds the test administrator. Call it inside the test's transaction. */
export async function createAdmin(client: pg.Client) {
  await client.query('insert into auth.users (id, email) values ($1, $2)', [ADMIN_ID, 'admin@example.test']);
  await client.query('insert into public.admin_users (user_id) values ($1)', [ADMIN_ID]);
}

/** Makes the following queries run with the permissions of an API request from this caller. */
export async function actAs(client: pg.Client, caller: Caller) {
  const claims = JSON.stringify({ role: caller.role, sub: caller.userId, aal: caller.aal });
  await client.query('reset role');
  await client.query("select set_config('request.jwt.claims', $1, true)", [claims]);
  await client.query(`set local role ${caller.role}`);
}

/** Returns to the database owner, who bypasses row level security. */
export async function actAsOwner(client: pg.Client) {
  await client.query('reset role');
}

/** Runs a query that must fail, and keeps the surrounding transaction usable. Returns the SQLSTATE. */
export async function errorCode(client: pg.Client, sql: string, values: unknown[] = []) {
  await client.query('savepoint expected_error');
  try {
    await client.query(sql, values);
  } catch (error) {
    await client.query('rollback to savepoint expected_error');
    return (error as pg.DatabaseError).code;
  }
  await client.query('release savepoint expected_error');
  return undefined;
}

/** Runs the callback as this caller, then undoes whatever it changed. */
export async function actingAs<T>(client: pg.Client, caller: Caller, run: () => Promise<T>): Promise<T> {
  await client.query('savepoint acting_as');
  try {
    await actAs(client, caller);
    return await run();
  } finally {
    await client.query('rollback to savepoint acting_as');
  }
}

/** Number of rows a statement touched, or 'denied' when the database refused it. */
export async function affected(client: pg.Client, sql: string): Promise<number | 'denied'> {
  try {
    return (await client.query(sql)).rowCount ?? 0;
  } catch (error) {
    if ((error as pg.DatabaseError).code === '42501') return 'denied';
    throw error;
  }
}
