import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import {
  ADMIN,
  ADMIN_WITHOUT_MFA,
  VISITOR,
  actAs,
  actAsOwner,
  actingAs,
  connect,
  createAdmin,
  errorCode,
} from './support';

const ID = '20000000-0000-4000-8000-000000000001';
const LOG = '20000000-0000-4000-8000-000000000002';
const NEWS = '20000000-0000-4000-8000-000000000003';
const THREAD = '20000000-0000-4000-8000-000000000004';
const STORY = '20000000-0000-4000-8000-000000000005';
const document = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});
const project = {
  title: 'Robot',
  slug: 'robot',
  description: 'A robot',
  category: 'Embedded',
  tags: ['C'],
  project_version: '1.0',
  project_started_on: '2026-01-31',
};
const log = { project_id: ID, title: 'First run', slug: 'first-run', summary: '', entry_date: '2026-02-01' };
const news = { title: 'Hello', slug: 'hello', summary: 'Short', media_position_x: 0, media_position_y: 100 };
const story = {
  thread_id: THREAD,
  title: 'Black belt',
  slug: 'black-belt',
  description: 'Short',
  cover_media_reference: '/belt.jpg',
  cover_alt: 'A belt',
  cover_position_x: 0,
  cover_position_y: 100,
  sort_order: 3,
  published_on: '2026-03-01',
  comments_enabled: false,
};

const SAVE = 'select version from public.save_content_draft($1, $2, $3, $4)';
const PUBLISH = 'select public.publish_content($1, $2, $3, $4, $5, $6) as saved';

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await createAdmin(db);
  await actAs(db, ADMIN);
});
afterEach(() => db.query('rollback'));

const saveDraft = async (kind: string, id: string, version: number, title = 'Draft') =>
  (await db.query(SAVE, [kind, id, version, { title }])).rows[0].version;
const publish = async (kind: string, id: string, version: number, fields: object, text = 'Hello') =>
  (await db.query(PUBLISH, [kind, id, version, { title: text }, fields, document(text)])).rows[0].saved;
const change = async (name: string, kind: string, id: string, version: number) =>
  (await db.query(`select * from public.${name}($1, $2, $3)`, [kind, id, version])).rows[0];
const one = async (sql: string, values: unknown[] = []) => (await db.query(sql, values)).rows[0];
const visible = (table: string, id: string) =>
  actingAs(db, VISITOR, async () => (await db.query(`select 1 from public.${table} where id = $1`, [id])).rowCount);

describe('drafts', () => {
  test('a draft is kept apart from the live tables', async () => {
    expect(await saveDraft('project', ID, 0)).toBe(1);
    expect(await saveDraft('project', ID, 1, 'Second')).toBe(2);
    expect((await one('select draft from content_items where id = $1', [ID])).draft).toEqual({ title: 'Second' });
    expect(await one('select 1 from threads where id = $1', [ID])).toBeUndefined();
  });

  test('a draft based on an older version changes nothing', async () => {
    await saveDraft('news', NEWS, 0, 'Mine');
    expect(await errorCode(db, SAVE, ['news', NEWS, 0, { title: 'Theirs' }])).toBe('CV409');
    expect((await one('select draft from content_items where id = $1', [NEWS])).draft).toEqual({ title: 'Mine' });
  });

  test('an ID cannot be used for another kind of content', async () => {
    await saveDraft('news', NEWS, 0);
    expect(await errorCode(db, SAVE, ['project', NEWS, 1, {}])).toBe('P0002');
  });

  test('discarding returns to the live version', async () => {
    await publish('news', NEWS, 0, news);
    await saveDraft('news', NEWS, 1);
    expect(await change('discard_content_draft', 'news', NEWS, 2)).toMatchObject({ version: 3, draft: null });
    expect((await one('select title from manual_news where id = $1', [NEWS])).title).toBe('Hello');
  });
});

describe('publishing', () => {
  test('creates the live row under the same ID and clears the draft', async () => {
    await saveDraft('project', ID, 0);
    expect(await publish('project', ID, 1, project)).toMatchObject({ version: 2, slug: 'robot', redirectedFrom: null });
    expect(await one('select title, status, destination, document from threads where id = $1', [ID])).toEqual({
      title: 'Robot',
      status: 'published',
      destination: 'projects',
      document: document('Hello'),
    });
    expect((await one('select draft from content_items where id = $1', [ID])).draft).toBeNull();
    expect(await visible('threads', ID)).toBe(1);
  });

  test('a project takes comments unless the owner closes them', async () => {
    const isOpen = async () => (await one('select comments_enabled from threads where id = $1', [ID])).comments_enabled;
    await publish('project', ID, 0, project);
    expect(await isOpen()).toBe(true);
    await publish('project', ID, 1, { ...project, comments_enabled: false });
    expect(await isOpen()).toBe(false);
  });

  test('a later draft leaves the live page alone', async () => {
    await publish('news', NEWS, 0, news);
    await saveDraft('news', NEWS, 1, 'Unfinished');
    expect(await one('select title, status, summary, media_position_x from manual_news where id = $1', [NEWS])).toEqual(
      { title: 'Hello', status: 'published', summary: 'Short', media_position_x: 0 },
    );
  });

  test('a project that is not ready changes nothing', async () => {
    await saveDraft('project', ID, 0);
    expect(await errorCode(db, PUBLISH, ['project', ID, 1, {}, { ...project, tags: [] }, document('')])).toBe('22023');
    expect(await one('select 1 from threads where id = $1', [ID])).toBeUndefined();
    expect((await one('select version from content_items where id = $1', [ID])).version).toBe(1);
  });

  test('an address in use is refused', async () => {
    await publish('news', NEWS, 0, news);
    expect(await errorCode(db, PUBLISH, ['news', LOG, 0, {}, news, document('')])).toBe('23505');
  });

  test('a dev log belongs to its project', async () => {
    await publish('project', ID, 0, project);
    await publish('devlog', LOG, 0, log);
    expect(await one('select project_id, status from project_dev_logs where id = $1', [LOG])).toEqual({
      project_id: ID,
      status: 'published',
    });
  });

  test('keeps the newest 30 versions', async () => {
    for (let version = 0; version < 32; version += 1) await publish('news', NEWS, version, news, `v${version}`);
    const { rows } = await db.query(
      "select snapshot->>'title' as title from content_revisions where item_id = $1 order by created_at",
      [NEWS],
    );
    expect(rows).toHaveLength(30);
    expect([rows[0].title, rows[29].title]).toEqual(['v2', 'v31']);
  });
});

describe('titles for sharing', () => {
  const sharing = { share_title: 'Read this', share_description: 'About it' };
  const stored = (table: string, id: string) =>
    one(`select share_title, share_description from public.${table} where id = $1`, [id]);

  test('are published with the item, and emptied with the next version', async () => {
    await publish('project', ID, 0, { ...project, ...sharing });
    await publish('news', NEWS, 0, { ...news, ...sharing });
    expect(await stored('threads', ID)).toEqual(sharing);
    expect(await stored('manual_news', NEWS)).toEqual(sharing);
    await publish('news', NEWS, 1, news);
    expect(await stored('manual_news', NEWS)).toEqual({ share_title: '', share_description: '' });
  });
});

describe('addresses', () => {
  const redirects = async () =>
    (await db.query('select slug from content_redirects order by slug')).rows.map((row) => row.slug);

  test('changing the address of a live item keeps the old one working', async () => {
    await publish('project', ID, 0, project);
    expect(await publish('project', ID, 1, { ...project, slug: 'robot-arm' })).toMatchObject({
      slug: 'robot-arm',
      redirectedFrom: 'robot',
    });
    expect(await redirects()).toEqual(['robot']);
    // Going back must not leave an address that redirects to itself.
    await publish('project', ID, 2, project);
    expect(await redirects()).toEqual(['robot-arm']);
  });

  test('the old address of an unpublished item is not public', async () => {
    await publish('news', NEWS, 0, news);
    await publish('news', NEWS, 1, { ...news, slug: 'hello-again' });
    const count = () =>
      actingAs(db, VISITOR, async () => (await db.query('select 1 from public.content_redirects')).rowCount);
    expect(await count()).toBe(1);
    await change('unpublish_content', 'news', NEWS, 2);
    expect(await count()).toBe(0);
  });
});

describe('journey stories', () => {
  beforeEach(() =>
    db.query(
      "insert into public.threads (id, title, slug, destination, status) values ($1, 'Karate', 'karate', 'journey', 'published')",
      [THREAD],
    ),
  );
  const entry = () => one('select * from public.thread_entries where subthread_id = $1', [STORY]);

  test('have their own title for sharing', async () => {
    await publish('journey', STORY, 0, { ...story, share_title: 'Read this', share_description: 'About it' });
    expect(await one('select share_title, share_description from thread_subthreads where id = $1', [STORY])).toEqual({
      share_title: 'Read this',
      share_description: 'About it',
    });
  });

  test('publishing writes the story and its text', async () => {
    await publish('journey', STORY, 0, story);
    expect(await one('select * from public.thread_subthreads where id = $1', [STORY])).toMatchObject({
      thread_id: THREAD,
      title: 'Black belt',
      description: 'Short',
      cover_alt: 'A belt',
      cover_position_x: 0,
      cover_position_y: 100,
      sort_order: 3,
      status: 'published',
    });
    expect(await entry()).toMatchObject({
      title: 'Black belt',
      comments_enabled: false,
      status: 'published',
      document: document('Hello'),
    });
    expect(await visible('thread_subthreads', STORY)).toBe(1);
  });

  test('comments and reactions stay with a story that is edited', async () => {
    await publish('journey', STORY, 0, story);
    const { id } = await entry();
    await actAsOwner(db);
    await db.query("insert into public.entry_reactions (entry_id, visitor_hash, value) values ($1, 'hash', 1)", [id]);
    await actAs(db, ADMIN);
    expect(await publish('journey', STORY, 1, { ...story, slug: 'belt' }, 'Again')).toMatchObject({
      redirectedFrom: 'black-belt',
    });
    expect(await entry()).toMatchObject({ id, document: document('Again') });
    expect((await one('select count(*)::int from public.entry_reactions where entry_id = $1', [id])).count).toBe(1);
    expect(await one('select scope from public.content_redirects where item_id = $1', [STORY])).toEqual({
      scope: THREAD,
    });
  });

  test('an unpublished story leaves the page, the feed and the redirects', async () => {
    await publish('journey', STORY, 0, story);
    await publish('journey', STORY, 1, { ...story, slug: 'belt' });
    const found = () =>
      actingAs(db, VISITOR, async () =>
        one(
          `select exists (select 1 from public.thread_entries where subthread_id = $1) as text,
        exists (select 1 from public.journey_activity where subthread_id = $1) as feed,
        exists (select 1 from public.content_redirects where item_id = $1) as redirect`,
          [STORY],
        ),
      );
    expect(await found()).toEqual({ text: true, feed: true, redirect: true });
    await change('unpublish_content', 'journey', STORY, 2);
    expect(await found()).toEqual({ text: false, feed: false, redirect: false });
  });

  test('a story needs a journey thread and stays in it', async () => {
    await publish('project', ID, 0, project);
    expect(await errorCode(db, PUBLISH, ['journey', STORY, 0, {}, { ...story, thread_id: ID }, document('')])).toBe(
      '23503',
    );
    await publish('journey', STORY, 0, story);
    await db.query(
      "insert into public.threads (id, title, slug, destination) values ($1, 'Other', 'other', 'journey')",
      [LOG],
    );
    expect(await errorCode(db, PUBLISH, ['journey', STORY, 1, {}, { ...story, thread_id: LOG }, document('')])).toBe(
      '23503',
    );
  });

  test('new text from the earlier editor replaces the document', async () => {
    await publish('journey', STORY, 0, story);
    await db.query('update public.thread_entries set title = $2 where subthread_id = $1', [STORY, 'Renamed']);
    expect((await entry()).document).toEqual(document('Hello'));
    await db.query('update public.thread_entries set content = $2 where subthread_id = $1', [STORY, 'Newer']);
    expect((await entry()).document).toBeNull();
  });
});

describe('the columns of the earlier editors', () => {
  const OLD = { type: 'text', data: { text: 'Before' } };
  const PUBLISH_REPLACING = 'select public.publish_content($1, $2, 0, $3, $4, $5, $6)';
  beforeEach(async () => {
    await db.query(
      "insert into public.threads (id, title, slug, destination, status) values ($1, 'Karate', 'karate', 'journey', 'published')",
      [THREAD],
    );
    await publish('project', ID, 0, project);
    await db.query('select public.save_project($1, $2, $3)', [ID, {}, JSON.stringify([OLD])]);
    await db.query('delete from public.content_items');
  });

  const earlier: Record<string, () => Promise<unknown>> = {
    project: async () => {},
    devlog: async () => {
      await db.query(
        "insert into public.project_dev_logs (id, project_id, title, slug, status) values ($1, $2, 'Log', 'log', 'published')",
        [LOG, ID],
      );
      await db.query('select public.save_project_dev_log($1, $2, $3, $4)', [
        LOG,
        ID,
        { content: 'Before' },
        JSON.stringify([OLD]),
      ]);
    },
    news: () =>
      db.query("insert into public.manual_news (id, title, slug, body) values ($1, 'Hello', 'hello', 'Before')", [
        NEWS,
      ]),
    journey: async () => {
      await db.query(
        "insert into public.thread_subthreads (id, thread_id, title, slug, status) values ($1, $2, 'Belt', 'belt', 'published')",
        [STORY, THREAD],
      );
      const { id } = await one(
        "insert into public.thread_entries (thread_id, subthread_id, title, published_on, content, status) values ($1, $2, 'Belt', '2026-01-01', 'Before', 'published') returning id",
        [THREAD, STORY],
      );
      await db.query(
        "insert into public.thread_media (entry_id, media_type, media_reference) values ($1, 'image', '/Before.jpg')",
        [id],
      );
    },
  };
  const everything = () =>
    actingAs(db, VISITOR, async () => {
      const tables = [
        'threads',
        'project_blocks',
        'project_dev_logs',
        'project_devlog_blocks',
        'manual_news',
        'thread_subthreads',
        'thread_entries',
        'thread_media',
      ];
      const rows = [];
      for (const table of tables) rows.push((await db.query(`select to_jsonb(t) as row from public.${table} t`)).rows);
      return JSON.stringify(rows);
    });

  test.each([
    ['project', ID, project],
    ['devlog', LOG, log],
    ['news', NEWS, news],
    ['journey', STORY, story],
  ])(
    'publishing a %s replaces the text of the earlier editor and keeps it in the history',
    async (kind, id, fields) => {
      await earlier[kind]();
      if (kind !== 'project') await publish('project', ID, 0, project);
      expect(await everything()).toContain('Before');
      await db.query(PUBLISH_REPLACING, [
        kind,
        id,
        { title: 'New' },
        { ...fields, plain_text: 'Shown' },
        document('Shown'),
        { title: 'Before' },
      ]);
      const visible = await everything();
      expect(visible).not.toContain('Before');
      expect(visible).toContain('Shown');
      const { rows } = await db.query(
        "select snapshot->>'title' as title from public.content_revisions where item_id = $1 order by created_at",
        [id],
      );
      expect(rows.map((row) => row.title)).toEqual(['Before', 'New']);

      // The same document again: the plain text must not clear it.
      await db.query('select public.publish_content($1, $2, 1, $3, $4, $5)', [
        kind,
        id,
        {},
        { ...fields, plain_text: 'Differs' },
        document('Shown'),
      ]);
      const table = { project: 'threads', devlog: 'project_dev_logs', news: 'manual_news' }[kind];
      const row = table
        ? await one(`select document from public.${table} where id = $1`, [id])
        : await one('select document from public.thread_entries where subthread_id = $1', [id]);
      expect(row.document).toEqual(document('Shown'));
    },
  );
});

describe('what is new', () => {
  const events = async () =>
    (await db.query('select kind, event from public.content_events order by happened_at, event')).rows;
  const share = (version: number) =>
    db.query('select public.publish_content_update($1, $2, $3, $4, $5, $6)', [
      'news',
      NEWS,
      version,
      {},
      news,
      document('Hello'),
    ]);

  test('the first publication keeps its date through edits and a time in the archive', async () => {
    await publish('news', NEWS, 0, news);
    await db.query("update public.content_events set happened_at = '2026-01-01'");
    await publish('news', NEWS, 1, news);
    await change('unpublish_content', 'news', NEWS, 2);
    const seen = () =>
      actingAs(db, VISITOR, async () => (await db.query('select 1 from public.content_events')).rowCount);
    expect(await seen()).toBe(0);
    await publish('news', NEWS, 3, news);
    expect(await seen()).toBe(1);
    expect(await one('select event, happened_at from public.content_events')).toEqual({
      event: 'published',
      happened_at: new Date('2026-01-01T00:00:00Z'),
    });
  });

  test('an edit is listed only when the owner shares it, and the first publication only once', async () => {
    await share(0);
    expect(await events()).toEqual([{ kind: 'news', event: 'published' }]);
    await share(1);
    expect(await events()).toEqual(expect.arrayContaining([{ kind: 'news', event: 'updated' }]));
    expect(await events()).toHaveLength(2);
  });

  test('a refused publication leaves no event', async () => {
    await publish('news', NEWS, 0, news);
    expect(
      await errorCode(db, 'select public.publish_content_update($1, $2, 0, $3, $4, $5)', [
        'news',
        NEWS,
        {},
        news,
        document('Hello'),
      ]),
    ).toBe('CV409');
    expect(await events()).toHaveLength(1);
  });
});

test.each([
  ['project', ID, project],
  ['devlog', LOG, log],
  ['news', NEWS, news],
  ['journey', STORY, story],
])('a %s can be longer than the columns of the earlier editors', async (kind, id, fields) => {
  await db.query(
    "insert into public.threads (id, title, slug, destination, status) values ($1, 'Karate', 'karate', 'journey', 'published')",
    [THREAD],
  );
  if (kind === 'devlog') await publish('project', ID, 0, project);
  expect(await publish(kind, id, 0, { ...fields, plain_text: 'a'.repeat(50_000) })).toMatchObject({ version: 1 });
});

describe('unpublishing and trash', () => {
  test('an unpublished item leaves the site and can be published again', async () => {
    await publish('news', NEWS, 0, news);
    await change('unpublish_content', 'news', NEWS, 1);
    expect(await visible('manual_news', NEWS)).toBe(0);
    await publish('news', NEWS, 2, news);
    expect(await visible('manual_news', NEWS)).toBe(1);
  });

  test('something that was never published cannot be unpublished', async () => {
    await saveDraft('news', NEWS, 0);
    expect(await errorCode(db, 'select public.unpublish_content($1, $2, $3)', ['news', NEWS, 1])).toBe('P0002');
  });

  test('a trashed project hides its dev logs, and both can come back', async () => {
    await publish('project', ID, 0, project);
    await publish('devlog', LOG, 0, log);
    expect((await change('trash_content', 'project', ID, 1)).trashed_at).toBeTruthy();
    expect([await visible('threads', ID), await visible('project_dev_logs', LOG)]).toEqual([0, 0]);
    expect(await errorCode(db, SAVE, ['project', ID, 2, {}])).toBe('22023');
    expect(await errorCode(db, PUBLISH, ['project', ID, 2, {}, project, document('')])).toBe('22023');

    expect((await change('recover_content', 'project', ID, 2)).trashed_at).toBeNull();
    expect(await visible('threads', ID)).toBe(0);
    await publish('project', ID, 3, project);
    expect([await visible('threads', ID), await visible('project_dev_logs', LOG)]).toEqual([1, 1]);
  });

  test('an unknown item cannot be trashed', async () => {
    expect(await errorCode(db, 'select public.trash_content($1, $2, $3)', ['news', NEWS, 0])).toBe('P0002');
  });
});

describe('the earlier editors', () => {
  test('saving blocks or text shows them instead of the older document', async () => {
    await publish('project', ID, 0, project);
    await publish('devlog', LOG, 0, log);
    await publish('news', NEWS, 0, news);
    const block = JSON.stringify([{ type: 'text', data: { text: 'Newer' } }]);
    await db.query("select public.save_project($1, '{}', $2)", [ID, block]);
    await db.query("select public.save_project_dev_log($1, $2, '{}', $3)", [LOG, ID, block]);
    await db.query("update public.manual_news set body = 'Newer' where id = $1", [NEWS]);
    for (const table of ['threads', 'project_dev_logs', 'manual_news']) {
      expect(
        await one(`select document from public.${table} where document is not null limit 1`),
        table,
      ).toBeUndefined();
    }
  });

  test('removing the last block empties the page', async () => {
    await publish('project', ID, 0, project);
    await publish('project', ID, 1, { ...project, plain_text: 'Hello' });
    expect((await one('select document from public.threads where id = $1', [ID])).document).toEqual(document('Hello'));
    await db.query("select public.save_project($1, '{}', '[]')", [ID]);
    expect((await one('select document from public.threads where id = $1', [ID])).document).toBeNull();
    await db.query('delete from public.threads where id = $1', [ID]);
  });

  test('saving other fields keeps the document', async () => {
    await publish('news', NEWS, 0, news);
    await db.query("update public.manual_news set title = 'Renamed' where id = $1", [NEWS]);
    expect((await one('select document from public.manual_news where id = $1', [NEWS])).document).toEqual(
      document('Hello'),
    );
  });
});

test.each([
  ['a visitor', VISITOR],
  ['the owner without MFA', ADMIN_WITHOUT_MFA],
])('%s cannot save, publish or trash', async (_, caller) => {
  await publish('news', NEWS, 0, news);
  await actAs(db, caller);
  expect(await errorCode(db, SAVE, ['news', NEWS, 1, {}])).toBe('42501');
  expect(await errorCode(db, PUBLISH, ['news', NEWS, 1, {}, news, document('')])).toBe('42501');
  expect(await errorCode(db, 'select public.trash_content($1, $2, $3)', ['news', NEWS, 1])).toBe('42501');
  expect(await errorCode(db, 'select public.archive_live_content($1, $2)', ['news', NEWS])).toBe(
    caller === VISITOR ? '42501' : undefined,
  );
  await actAsOwner(db);
  expect((await one('select status from manual_news where id = $1', [NEWS])).status).toBe('published');
});
