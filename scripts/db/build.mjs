import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', 'postgres']);
const migrationsDirectory = new URL('../../supabase/migrations/', import.meta.url);

/** Refuses anything that could be a real project: this script drops the database. */
function parseTestUrl(value) {
  if (!value) throw new Error('Set TEST_DATABASE_URL to a local PostgreSQL server.');
  const url = new URL(value);
  const name = url.pathname.slice(1);
  if (!LOCAL_HOSTS.has(url.hostname)) throw new Error('TEST_DATABASE_URL must point to a local server.');
  if (!/^[a-z0-9_]*test[a-z0-9_]*$/.test(name)) throw new Error('The database name must contain "test".');
  return { url, name };
}

async function withClient(connectionString, work) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** Applies the migrations after one version, up to and including another. Both may be left out. */
export async function applyMigrations(client, { after = '', until = '~' } = {}) {
  const files = (await readdir(migrationsDirectory)).filter((file) => file.endsWith('.sql')).sort();
  const waiting = files.filter((file) => {
    const version = file.split('_')[0];
    return version > after && version <= until;
  });
  for (const file of waiting) {
    try {
      await client.query(await readFile(new URL(file, migrationsDirectory), 'utf8'));
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${error.message}`, { cause: error });
    }
  }
  return waiting;
}

/**
 * Drops and recreates the test database, then applies every migration in order.
 * Pass `until` (a migration version) to stop after that migration.
 */
export async function buildTestDatabase(connectionString, { until } = {}) {
  const { url, name } = parseTestUrl(connectionString);
  const maintenance = new URL(url);
  maintenance.pathname = '/postgres';

  await withClient(maintenance.href, async (client) => {
    await client.query(`drop database if exists ${name} with (force)`);
    await client.query(`create database ${name}`);
  });

  return withClient(url.href, async (client) => {
    await client.query(await readFile(new URL('./bootstrap.sql', import.meta.url), 'utf8'));
    return applyMigrations(client, { until });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const applied = await buildTestDatabase(process.env.TEST_DATABASE_URL, { until: process.argv[2] });
  console.log(`Applied ${applied.length} migrations.`);
}
