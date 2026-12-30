import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { VISITOR, actAs, actAsOwner, connect } from './support';

const PROJECT = '81000000-0000-4000-8000-000000000001';
const LOG = '81000000-0000-4000-8000-000000000002';
const THREAD = '81000000-0000-4000-8000-000000000003';
const STORY = '81000000-0000-4000-8000-000000000004';
const NEWS = '81000000-0000-4000-8000-000000000005';

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await db.query('delete from public.content_events');
  await db.query(
    `insert into public.threads (id, title, slug, destination, status, description, cover_media_reference) values
      ($1, 'Robot', 'updates-robot', 'projects', 'published', 'A robot', '/robot.jpg'),
      ($2, 'Judo', 'updates-judo', 'journey', 'published', '', null)`,
    [PROJECT, THREAD],
  );
  await db.query(
    `insert into public.project_dev_logs (id, project_id, title, slug, entry_date, kind, version, status, summary)
    values ($1, $2, 'Two arms', 'two-arms', '2026-01-01', 'release', '2.0', 'published', 'Faster')`,
    [LOG, PROJECT],
  );
  await db.query(
    `insert into public.thread_subthreads (id, thread_id, title, slug, status, description)
    values ($1, $2, 'New belt', 'belt', 'published', 'Finally')`,
    [STORY, THREAD],
  );
  await db.query(
    "insert into public.manual_news (id, title, slug, body, status) values ($1, 'Hello', 'updates-news', 'The text', 'published')",
    [NEWS],
  );
  await db.query(
    `insert into public.content_events (kind, item_id, event, happened_at) values
      ('project', $1, 'published', '2026-01-01'), ('devlog', $2, 'published', '2026-01-02'),
      ('journey', $3, 'published', '2026-01-03'), ('news', $4, 'published', '2026-01-04'),
      ('project', $1, 'updated', '2026-01-05')`,
    [PROJECT, LOG, STORY, NEWS],
  );
  await actAs(db, VISITOR);
});
afterEach(() => db.query('rollback'));

async function updates(choice = '') {
  const { rows } = await db.query(`select public.public_updates(${choice}) as answer`);
  return rows[0].answer;
}
const paths = ({ updates: list }: { updates: { path: string }[] }) => list.map(({ path }) => path);

test('lists each public item once, at its latest event', async () => {
  const { total, updates: list } = await updates();
  expect(total).toBe(4);
  expect(list).toEqual([
    expect.objectContaining({
      kind: 'project',
      event: 'updated',
      path: '/projects/updates-robot',
      parent: null,
      image: { src: '/robot.jpg', alt: '', focalX: 50, focalY: 50 },
    }),
    expect.objectContaining({ kind: 'news', path: '/news/updates-news', summary: '', body: 'The text', image: null }),
    expect.objectContaining({
      kind: 'journey',
      path: '/journey/updates-judo/belt',
      parent: { title: 'Judo', path: '/journey/updates-judo' },
      summary: 'Finally',
    }),
    expect.objectContaining({
      kind: 'devlog',
      isRelease: true,
      version: '2.0',
      path: '/projects/updates-robot/devlog/two-arms',
      parent: { title: 'Robot', path: '/projects/updates-robot' },
    }),
  ]);
});

test('can be limited to kinds, chosen items and a page', async () => {
  expect(paths(await updates("p_kinds => '{news,journey}'"))).toEqual([
    '/news/updates-news',
    '/journey/updates-judo/belt',
  ]);
  expect(paths(await updates(`p_items => '{${LOG}}'`))).toEqual(['/projects/updates-robot/devlog/two-arms']);
  expect(paths(await updates('p_limit => 3, p_page => 2'))).toEqual(['/projects/updates-robot/devlog/two-arms']);
});

test('leaves out an unpublished project and its dev logs', async () => {
  await actAsOwner(db);
  await db.query("update public.threads set status = 'archived' where id = $1", [PROJECT]);
  await actAs(db, VISITOR);
  expect(paths(await updates())).toEqual(['/news/updates-news', '/journey/updates-judo/belt']);
});
