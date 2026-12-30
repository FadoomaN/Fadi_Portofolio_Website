import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { applyMigrations, buildTestDatabase } from '../../scripts/db/build.mjs';
import production from '../../supabase/production-schema.json';
import { actingAs, VISITOR } from './support';

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;

/**
 * What visitors read directly, now and after the upgrade. Left out on purpose: the contact details, which
 * come from get_public_contact() after the upgrade, and the tables of the first version, which no page reads.
 */
const PUBLIC_TABLES = {
  about_content: '*',
  about_sections: '*',
  // The database hides who wrote it and why it was held.
  entry_comments: 'id, entry_id, parent_comment_id, author_name, body, status, created_at, updated_at',
  experiences: '*',
  journey_activity: '*',
  journey_categories: '*',
  manual_news: '*',
  project_blocks: '*',
  project_dev_logs: '*',
  project_devlog_blocks: '*',
  site_footer_settings: '*',
  site_profile: '*',
  thread_entries: '*',
  thread_media: '*',
  thread_subthreads: '*',
  threads: '*',
};
const JUDO_STORY = '20000000-0000-4000-8000-0000000000b1';
const ROBOT_LOG = '20000000-0000-4000-8000-0000000000e1';

let db: pg.Client;
let everyTable: Record<string, string>;
let before: Tables;
let visibleBefore: Tables;

async function readTable(name: string, columns = '*') {
  const { rows } = await db.query<{ row: Row }>(
    `select to_jsonb(t) as row from (select ${columns} from public.${name}) t`,
  );
  return rows.map(({ row }) => row);
}

async function readTables(wanted: Record<string, string>) {
  const tables: Tables = {};
  for (const [name, columns] of Object.entries(wanted)) tables[name] = await readTable(name, columns);
  return tables;
}

async function readAsVisitor() {
  await db.query('begin');
  const tables = await actingAs(db, VISITOR, () => readTables(PUBLIC_TABLES));
  await db.query('rollback');
  return tables;
}

/** The rows with only the columns that they had before, in a fixed order. */
function withColumnsOf(earlier: Row[], rows: Row[]) {
  const columns = Object.keys(earlier[0] ?? {});
  return inOrder(rows.map((row) => Object.fromEntries(columns.map((column) => [column, row[column]]))));
}

const inOrder = (rows: Row[]) => rows.toSorted((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  url.pathname += '_upgrade';
  await buildTestDatabase(url.href, { until: production.equivalentToMigration });
  db = new pg.Client({ connectionString: url.href });
  await db.connect();
  await db.query(await readFile('tests/db/earlier-content.sql', 'utf8'));

  const { rows } = await db.query<{ name: string }>(
    "select tablename as name from pg_tables where schemaname = 'public' and tablename <> 'videos'",
  );
  everyTable = Object.fromEntries(rows.map(({ name }) => [name, '*']));
  before = await readTables(everyTable);
  visibleBefore = await readAsVisitor();
  await applyMigrations(db, { after: production.equivalentToMigration });
});
afterAll(() => db?.end());

/** The portrait gets its position as numbers, which counts as an edit of the profile. */
function withoutProfileEditTime(tables: Tables): Tables {
  const profiles = tables.site_profile.map((profile) => ({ ...profile, updated_at: null }));
  return { ...tables, site_profile: profiles };
}

describe('bringing production up to date', () => {
  test('changes nothing that is stored', async () => {
    const now = withoutProfileEditTime(await readTables(everyTable));
    for (const [name, rows] of Object.entries(withoutProfileEditTime(before))) {
      expect(withColumnsOf(rows, now[name]), name).toEqual(withColumnsOf(rows, rows));
    }
  });

  test('shows visitors the same content as before', async () => {
    const visibleNow = withoutProfileEditTime(await readAsVisitor());
    for (const [name, rows] of Object.entries(withoutProfileEditTime(visibleBefore))) {
      expect(rows.length, `${name} has something to compare`).toBeGreaterThan(0);
      expect(withColumnsOf(rows, visibleNow[name]), name).toEqual(withColumnsOf(rows, rows));
    }
  });

  test('gives earlier content the dates it already shows', async () => {
    const { rows } = await db.query(
      `select item_id, happened_at at time zone 'Europe/Stockholm' as shown from public.content_events
      where item_id = any ($1)`,
      [[JUDO_STORY, ROBOT_LOG]],
    );
    const dates = Object.fromEntries(rows.map(({ item_id, shown }) => [item_id, shown.toDateString()]));
    expect(dates).toEqual({ [JUDO_STORY]: 'Tue May 06 2025', [ROBOT_LOG]: 'Tue Mar 04 2025' });
  });

  test('knows the uploaded files, keeps the portrait in place, and logs nothing by itself', async () => {
    expect(await readTable('media_assets')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'admin/with-details.png', type: 'image/png', bytes: 2048 }),
        expect.objectContaining({ path: 'admin/without-details', type: 'application/octet-stream', bytes: 0 }),
      ]),
    );
    expect(await readTable('site_profile')).toEqual([expect.objectContaining({ portrait_focal_y: 0 })]);
    expect(await readTable('admin_activity')).toEqual([]);
  });
});
