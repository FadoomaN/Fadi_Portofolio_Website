import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { ADMIN, VISITOR, actAs, actAsOwner, connect, createAdmin, errorCode } from './support';

const PROJECT = '80000000-0000-4000-8000-000000000001';
const HIDDEN_PROJECT = '80000000-0000-4000-8000-000000000002';
const ENTRY = '80000000-0000-4000-8000-000000000003';
const DOCUMENT = {
  type: 'doc',
  content: [
    { type: 'paragraph' },
    { type: 'image', attrs: { src: '/first.jpg', alt: 'A robot', focalX: 10, focalY: 20 } },
    { type: 'image', attrs: { src: '/second.jpg' } },
  ],
};
const PUBLISH = "select public.publish_content('devlog', $1, $2, $3, $4, $5)";

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await createAdmin(db);
  await db.query(
    `insert into public.threads (id, title, slug, destination, status) values
      ($1, 'Robot', 'entries-robot', 'projects', 'published'), ($2, 'Secret', 'entries-secret', 'projects', 'draft')`,
    [PROJECT, HIDDEN_PROJECT],
  );
});
afterEach(() => db.query('rollback'));

type Entry = { slug: string; date: string; kind?: string; version?: string; status?: string; project?: string };
async function add(...entries: Entry[]) {
  await actAsOwner(db);
  for (const { slug, date, kind = 'log', version = null, status = 'published', project = PROJECT } of entries) {
    await db.query(
      `insert into public.project_dev_logs (project_id, title, slug, entry_date, kind, version, status, created_at)
      values ($1, 'Entry ' || $2, $2, $3, $4, $5, $6, clock_timestamp())`,
      [project, slug, date, kind, version, status],
    );
  }
  await actAs(db, VISITOR);
}
const answerOf = async (sql: string, values: unknown[]) => (await db.query(`select ${sql} as answer`, values)).rows[0];
const entries = async (kind: string | null = null, limit = 20, page = 1) =>
  (await answerOf('public.project_entries($1, $2, $3, $4)', [PROJECT, kind, limit, page])).answer;
const slugs = ({ entries: list }: { entries: Entry[] }) => list.map(({ slug }) => slug);

describe('the entries of a project', () => {
  test('are logs and releases together, newest first, in pages', async () => {
    await add(
      { slug: 'first', date: '2026-01-01' },
      { slug: 'v1', date: '2026-02-01', kind: 'release', version: '1.0' },
      { slug: 'same-day', date: '2026-02-01' },
      { slug: 'draft', date: '2026-03-01', status: 'draft' },
    );
    const all = await entries();
    expect(all.total).toBe(3);
    expect(slugs(all)).toEqual(['same-day', 'v1', 'first']);
    expect(slugs(await entries('release'))).toEqual(['v1']);
    expect(slugs(await entries(null, 2, 2))).toEqual(['first']);
  });

  test('stay hidden with a project that is not public', async () => {
    await add({ slug: 'secret', date: '2026-01-01', project: HIDDEN_PROJECT });
    expect((await answerOf('public.project_entries($1)', [HIDDEN_PROJECT])).answer).toEqual({ total: 0, entries: [] });
  });

  test('lead to the one after and the one before', async () => {
    await add(
      { slug: 'a', date: '2026-01-01' },
      { slug: 'b', date: '2026-01-02' },
      { slug: 'hidden', date: '2026-01-03', status: 'draft' },
      { slug: 'c', date: '2026-01-04' },
    );
    const neighboursOf = async (slug: string) => {
      const sql = `public.project_entry_neighbours((select id from public.project_dev_logs where slug = $1 and project_id = $2))`;
      const { newer, older } = (await answerOf(sql, [slug, PROJECT])).answer;
      return [newer?.slug, older?.slug];
    };
    expect(await neighboursOf('a')).toEqual(['b', undefined]);
    expect(await neighboursOf('b')).toEqual(['c', 'a']);
    expect(await neighboursOf('c')).toEqual([undefined, 'b']);
  });

  test('are counted, with the latest release and entry', async () => {
    await add(
      { slug: 'v2', date: '2026-02-01', kind: 'release', version: '2.0' },
      { slug: 'v1', date: '2026-01-01', kind: 'release', version: '1.0' },
      { slug: 'log', date: '2026-03-01' },
    );
    const { rows } = await db.query('select * from public.project_progress($1)', [[PROJECT, HIDDEN_PROJECT]]);
    expect(rows[0]).toMatchObject({
      logs: '1',
      releases: '2',
      latest_release: { slug: 'v2', version: '2.0', date: '2026-02-01' },
      latest_entry: { slug: 'log', kind: 'log' },
    });
    expect(rows[1]).toMatchObject({ logs: '0', releases: '0', latest_release: null, latest_entry: null });
  });
});

describe('a release', () => {
  const fields = {
    project_id: PROJECT,
    title: 'Two arms',
    slug: 'two-arms',
    summary: '',
    entry_date: '2026-02-01',
    version: '2.0',
    kind: 'release',
    changes: [{ type: 'added', text: 'A second arm' }],
  };
  const publish = (version: number, change = {}) =>
    db.query(PUBLISH, [ENTRY, version, {}, { ...fields, ...change }, DOCUMENT]);
  beforeEach(() => actAs(db, ADMIN));

  test('is published like a dev log, with its changes and the first image of its text', async () => {
    await publish(0);
    await actAs(db, VISITOR);
    const { entries: list } = await entries();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      kind: 'release',
      version: '2.0',
      changes: fields.changes,
      image: { src: '/first.jpg', alt: 'A robot', focalX: 10, focalY: 20 },
    });
    expect(Date.parse(list[0].publishedAt)).not.toBeNaN();
  });

  test('can become a log without a version, and a release again', async () => {
    await publish(0);
    await publish(1, { kind: 'log', version: null, changes: [] });
    expect((await entries()).entries[0]).toMatchObject({ kind: 'log', version: null, changes: [] });
    await publish(2);
    expect((await entries()).entries[0]).toMatchObject({ kind: 'release', version: '2.0' });
  });

  test('needs a version, and a list of at most 40 changes', async () => {
    const values = (change: object) => [ENTRY, 0, {}, { ...fields, ...change }, DOCUMENT];
    expect(await errorCode(db, PUBLISH, values({ version: ' ' }))).toBe('23514');
    expect(await errorCode(db, PUBLISH, values({ changes: {} }))).toBe('23514');
    expect(await errorCode(db, PUBLISH, values({ changes: Array(41).fill(fields.changes[0]) }))).toBe('23514');
  });
});
