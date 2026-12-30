import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { ADMIN, actAs, actAsOwner, connect, createAdmin } from './support';

const PROJECT = '70000000-0000-4000-8000-000000000001';
const THREAD = '70000000-0000-4000-8000-000000000002';

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await createAdmin(db);
  await db.query('delete from public.page_views');
  await db.query(
    `insert into public.threads (id, title, slug, destination, status) values
      ($1, 'Robot', 'views-robot', 'projects', 'published'), ($2, 'Judo', 'views-judo', 'journey', 'published')`,
    [PROJECT, THREAD],
  );
  await db.query(
    `insert into public.project_dev_logs (project_id, title, slug, entry_date, status) values
      ($1, 'First steps', 'first', '2026-01-01', 'published'), ($1, 'Secret', 'secret', '2026-01-01', 'draft')`,
    [PROJECT],
  );
  await db.query(
    `insert into public.thread_subthreads (thread_id, title, slug, status) values
      ($1, 'New belt', 'belt', 'published'), ($1, 'Unfinished', 'draft', 'draft')`,
    [THREAD],
  );
  await db.query("insert into public.manual_news (title, slug, status) values ('Hello', 'views-news', 'published')");
});
afterEach(() => db.query('rollback'));

async function open(path: string) {
  await actAs(db, { role: 'service_role' });
  await db.query('select public.count_page_view($1)', [path]);
  await actAsOwner(db);
}
async function summary(days: number) {
  await actAs(db, ADMIN);
  const { rows } = await db.query('select public.page_view_summary($1) as answer', [days]);
  await actAsOwner(db);
  return rows[0].answer;
}

describe('page views', () => {
  test.each([
    ['/', 'Home'],
    ['/journey/views-judo', 'Judo'],
    ['/journey/views-judo/belt', 'New belt'],
    ['/projects/views-robot', 'Robot'],
    ['/projects/views-robot/devlog', 'Robot, dev log'],
    ['/projects/views-robot/devlog/first', 'First steps'],
    ['/news/views-news', 'Hello'],
  ])('are counted for %s', async (path, title) => {
    await open(path);
    await open(path);
    expect((await summary(7)).pages).toEqual([{ path, title, views: 2 }]);
  });

  test.each([
    '/made-up',
    '/login',
    '/projects/views-judo',
    '/journey/views-judo/draft',
    '/projects/views-robot/devlog/secret',
    '',
  ])('are not counted for %j', async (path) => {
    await open(path);
    expect((await summary(7)).total).toBe(0);
  });

  test('are shown for a year at most', async () => {
    expect((await summary(1_000_000)).days).toHaveLength(365);
    expect((await summary(-5)).days).toHaveLength(1);
  });

  test('are summed per day and compared with the days before', async () => {
    await open('/about');
    await db.query(
      `insert into public.page_views (day, path, title, views) values
        (public.site_today() - 6, '/about', 'About me', 4),
        (public.site_today() - 7, '/about', 'About me', 5),
        (public.site_today() - 13, '/', 'Home', 6),
        (public.site_today() - 14, '/', 'Home', 100)`,
    );
    const { total, before, days, pages } = await summary(7);
    expect({ total, before }).toEqual({ total: 5, before: 11 });
    expect(days.map(({ views }: { views: number }) => views)).toEqual([4, 0, 0, 0, 0, 0, 1]);
    // The present name, with the views from when it had another.
    expect(pages).toEqual([{ path: '/about', title: 'About', views: 5 }]);
  });
});
