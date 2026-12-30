import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { expect, test } from 'vitest';
import { buildTestDatabase } from '../../scripts/db/build.mjs';
import production from '../../supabase/production-schema.json';

test('the migrations rebuild the schema that production runs', async () => {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  url.pathname += '_production';
  await buildTestDatabase(url.href, { until: production.equivalentToMigration });

  const client = new pg.Client({ connectionString: url.href });
  await client.connect();
  try {
    const { rows } = await client.query<{ kind: string; hash: string }>(
      await readFile('scripts/db/schema-fingerprint.sql', 'utf8'),
    );
    expect(Object.fromEntries(rows.map((row) => [row.kind, row.hash]))).toEqual(production.objects);
  } finally {
    await client.end();
  }
});
