import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EXPORTED, NOT_EXPORTED } from '@/lib/server/export';
import { ADMIN, ADMIN_WITHOUT_MFA, OTHER_USER, VISITOR, actingAs, affected, connect, createAdmin } from './support';

/**
 * Every public table must be listed here, so a new table cannot ship without a
 * decision about who may read it.
 *
 * - open: all rows are meant for visitors.
 * - published: visitors see only rows matching the condition.
 * - ownerOnly: only the owner with MFA sees rows.
 * - serverOnly: no browser session sees rows, not even the owner's.
 */
const tables: Record<string, 'open' | 'ownerOnly' | 'serverOnly' | { published: string }> = {
  about_content: 'open',
  about_sections: 'open',
  admin_activity: 'ownerOnly',
  admin_contact_settings: 'ownerOnly',
  admin_notes: 'ownerOnly',
  admin_sign_ins: 'ownerOnly',
  admin_users: 'ownerOnly',
  checked_visitors: 'serverOnly',
  comment_rules: 'ownerOnly',
  contact_messages: 'ownerOnly',
  contact_submission_limits: 'serverOnly',
  content_events: { published: "item_id = '10000000-0000-4000-8000-0000000000a3'" },
  content_items: 'ownerOnly',
  content_redirects: { published: "slug = 'old-project'" },
  content_revisions: 'ownerOnly',
  content_schedule: 'ownerOnly',
  content_templates: 'ownerOnly',
  entry_comments: { published: "status = 'published'" },
  entry_reactions: 'ownerOnly',
  experiences: { published: "status = 'published'" },
  feedback_rate_limits: 'serverOnly',
  journey_activity: { published: "subthread_id = '10000000-0000-4000-8000-0000000000b1'" },
  journey_categories: 'open',
  journey_threads: { published: "status = 'published'" },
  journey_updates: { published: "thread_id = '10000000-0000-4000-8000-0000000000e1'" },
  manual_news: { published: "status = 'published'" },
  media_assets: 'ownerOnly',
  newsletter_deliveries: 'ownerOnly',
  newsletter_settings: 'ownerOnly',
  newsletter_subscribers: 'ownerOnly',
  newsletters: 'ownerOnly',
  owner_notifications: 'ownerOnly',
  page_views: 'ownerOnly',
  poll_answers: 'ownerOnly',
  polls: 'ownerOnly',
  project_blocks: { published: "project_id = '10000000-0000-4000-8000-0000000000a3'" },
  project_dev_logs: { published: "id = '10000000-0000-4000-8000-0000000000d1'" },
  project_devlog_blocks: { published: "devlog_id = '10000000-0000-4000-8000-0000000000d1'" },
  project_updates: { published: "project_id = '10000000-0000-4000-8000-0000000000f1'" },
  projects: { published: "status = 'published'" },
  public_contact_settings: 'ownerOnly',
  request_limits: 'serverOnly',
  shared_blocks: { published: "name = 'On a public page'" },
  site_footer_settings: 'open',
  site_profile: 'open',
  site_settings: 'open',
  thread_entries: { published: "id = '10000000-0000-4000-8000-0000000000c1'" },
  thread_media: { published: "media_reference = '/public.jpg'" },
  thread_redirects: { published: "slug = 'old-journey'" },
  thread_subthreads: { published: "id = '10000000-0000-4000-8000-0000000000b1'" },
  threads: { published: "status = 'published'" },
};

const names = Object.keys(tables);
const outsiders = [
  { name: 'a visitor', caller: VISITOR },
  { name: 'a signed-in user who is not the owner', caller: OTHER_USER },
  { name: 'the owner without MFA', caller: ADMIN_WITHOUT_MFA },
];

let db: pg.Client;

const count = async (table: string, condition = 'true') =>
  Number((await db.query(`select count(*) from public.${table} where ${condition}`)).rows[0].count);

async function firstColumn(table: string): Promise<string> {
  const { rows } = await db.query(
    `select column_name from information_schema.columns
     where table_schema = 'public' and table_name = $1 order by ordinal_position limit 1`,
    [table],
  );
  return rows[0].column_name;
}

async function visibleRows(table: string) {
  try {
    return await count(table);
  } catch (error) {
    if ((error as { code?: string }).code === '42501') return 0;
    throw error;
  }
}

beforeAll(async () => {
  db = await connect();
  await db.query('begin');
  await createAdmin(db);
  await db.query('insert into auth.users (id) values ($1)', [OTHER_USER.userId]);
  await db.query(await readFile(new URL('./fixtures.sql', import.meta.url), 'utf8'));
});

afterAll(async () => {
  await db?.query('rollback');
  await db?.end();
});

describe('coverage', () => {
  it('lists every public table', async () => {
    const { rows } = await db.query("select tablename from pg_tables where schemaname = 'public' order by tablename");
    const found = rows.map((row) => row.tablename);
    expect(found).toEqual([...names].sort());
  });

  it('exports every table, or leaves it out on purpose', () => {
    expect([...Object.keys(EXPORTED), ...NOT_EXPORTED].sort()).toEqual([...names].sort());
  });

  it('has row-level security on every public table', async () => {
    const { rows } = await db.query("select tablename from pg_tables where schemaname = 'public' and not rowsecurity");
    expect(rows).toEqual([]);
  });

  it.each(names)('has a fixture row in %s', async (table) => {
    expect(await count(table)).toBeGreaterThan(0);
  });
});

describe.each(outsiders)('$name', ({ caller }) => {
  it.each(names)('reads only what is public in %s', async (table) => {
    const access = tables[table];
    let expected = 0;
    if (access === 'open') expected = await count(table);
    else if (typeof access === 'object') expected = await count(table, access.published);
    // The app looks up membership before MFA, to send the owner to the code prompt.
    else if (table === 'admin_users' && caller === ADMIN_WITHOUT_MFA) expected = 1;

    expect(await actingAs(db, caller, () => visibleRows(table))).toBe(expected);
  });

  it.each(names)('cannot insert, update or delete in %s', async (table) => {
    const column = await firstColumn(table);

    expect(await actingAs(db, caller, () => affected(db, `insert into public.${table} default values`))).toBe('denied');
    expect([0, 'denied']).toContain(
      await actingAs(db, caller, () => affected(db, `update public.${table} set ${column} = ${column}`)),
    );
    expect([0, 'denied']).toContain(await actingAs(db, caller, () => affected(db, `delete from public.${table}`)));
  });

  it('cannot save About', async () => {
    const save = actingAs(db, caller, () => affected(db, "select public.save_about('Changed', '[]'::jsonb)"));
    expect(await save).toBe('denied');
  });

  it('cannot upload, replace or delete media', async () => {
    await db.query("insert into storage.objects (bucket_id, name) values ('media', 'test.png') on conflict do nothing");
    expect(
      await actingAs(db, caller, () =>
        affected(db, "insert into storage.objects (bucket_id, name) values ('media', 'mine.png')"),
      ),
    ).toBe('denied');
    expect([0, 'denied']).toContain(
      await actingAs(db, caller, () => affected(db, "update storage.objects set name = 'mine.png'")),
    );
    expect([0, 'denied']).toContain(await actingAs(db, caller, () => affected(db, 'delete from storage.objects')));
  });

  it('cannot list media files', async () => {
    await db.query("insert into storage.objects (bucket_id, name) values ('media', 'listed.png')");
    expect(await actingAs(db, caller, () => affected(db, 'select name from storage.objects'))).toBe(0);
  });

  it('cannot publish a comment without the server', async () => {
    const publish = actingAs(db, caller, () =>
      affected(
        db,
        `select public.publish_checked_comment(
        '10000000-0000-4000-8000-0000000000c1', gen_random_uuid(), 'Reader', 'Hello', gen_random_uuid())`,
      ),
    );
    expect(await publish).toBe('denied');
  });

  it('cannot see who wrote a comment', async () => {
    expect(await actingAs(db, caller, () => affected(db, 'select visitor_hash from public.entry_comments'))).toBe(
      'denied',
    );
  });
});

it('does not tell visitors what the owner calls a shared block', async () => {
  const read = (column: string) =>
    actingAs(db, VISITOR, () => affected(db, `select ${column} from public.shared_blocks`));
  expect(await read('document')).toBe(1);
  for (const column of ['name', 'created_at', 'updated_at']) expect(await read(column)).toBe('denied');
});

describe('owner', () => {
  const editable = names.filter(
    (name) =>
      // Only a trigger writes the activity.
      (typeof tables[name] === 'object' && name !== 'journey_activity') ||
      [
        'about_content',
        'about_sections',
        'contact_messages',
        'public_contact_settings',
        'site_footer_settings',
        'site_profile',
      ].includes(name),
  );

  it.each(names.filter((name) => tables[name] !== 'serverOnly'))('reads every row in %s', async (table) => {
    expect(await actingAs(db, ADMIN, () => visibleRows(table))).toBe(await count(table));
  });

  it.each(names.filter((name) => tables[name] === 'serverOnly'))('cannot read %s', async (table) => {
    expect(await actingAs(db, ADMIN, () => visibleRows(table))).toBe(0);
  });

  it.each(editable)('updates %s', async (table) => {
    // Comments and messages only allow changes to the columns that the inbox uses.
    const column = { entry_comments: 'status', contact_messages: 'read_at' }[table] ?? (await firstColumn(table));
    const changed = await actingAs(db, ADMIN, () => affected(db, `update public.${table} set ${column} = ${column}`));
    expect(changed).toBe(await count(table));
  });
});

it('does not tell visitors when the owner read a comment', async () => {
  await db.query("update public.entry_comments set updated_at = '2020-01-01'");
  const changed = () => count('entry_comments', "updated_at <> '2020-01-01'");
  await actingAs(db, ADMIN, async () => {
    expect(await affected(db, 'update public.entry_comments set seen_at = now()')).toBeGreaterThan(0);
    expect(await changed()).toBe(0);
    await db.query("update public.entry_comments set status = 'rejected' where status = 'published'");
    expect(await changed()).toBeGreaterThan(0);
  });
});
