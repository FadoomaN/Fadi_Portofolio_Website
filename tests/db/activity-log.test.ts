import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { ADMIN, actAs, actAsOwner, connect, createAdmin, errorCode } from './support';

const NEWS = '60000000-0000-4000-8000-000000000001';
const THREAD = '60000000-0000-4000-8000-000000000002';
const CATEGORY = '60000000-0000-4000-8000-000000000003';
const TEMPLATE = '60000000-0000-4000-8000-000000000004';
const DOCUMENT = { type: 'doc', content: [{ type: 'paragraph' }] };

let db: pg.Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query('begin');
  await createAdmin(db);
  // Other test files leave rows behind.
  await db.query('delete from public.admin_activity');
  await actAs(db, ADMIN);
});
afterEach(() => db.query('rollback'));

const activity = async () =>
  (await db.query('select action, kind, title from public.admin_activity order by id')).rows.map(
    ({ action, kind, title }) => `${action} ${kind} ${title}`.trim(),
  );
/** Everything in a test has the same time, so what was done before has to become older. */
async function aMinutePasses() {
  await actAsOwner(db);
  await db.query('set local session_replication_role = replica');
  await db.query("update public.admin_activity set happened_at = happened_at - interval '1 minute'");
  await db.query("update public.content_items set published_at = published_at - interval '1 minute'");
  await db.query('set local session_replication_role = origin');
  await actAs(db, ADMIN);
}
async function change(name: string, version: number) {
  await aMinutePasses();
  await db.query(`select public.${name}('news', $1, $2)`, [NEWS, version]);
}
const saveDraft = (version: number, title: string) =>
  db.query("select public.save_content_draft('news', $1, $2, $3)", [NEWS, version, { title }]);
async function publish(version: number, title: string) {
  await aMinutePasses();
  const fields = { title, slug: 'hello', summary: '' };
  await db.query("select public.publish_content('news', $1, $2, $3, $4, $5)", [
    NEWS,
    version,
    { title },
    fields,
    DOCUMENT,
  ]);
}

describe('the activity log', () => {
  test('follows an item from its first publication until it is deleted, but not each saved draft', async () => {
    await saveDraft(0, 'Hello');
    await publish(1, 'Hello');
    await publish(2, 'Hello again');
    await change('unpublish_content', 3);
    await publish(4, 'Hello again');
    await change('trash_content', 5);
    await change('recover_content', 6);
    await change('trash_content', 7);
    await change('delete_content', 8);
    expect(await activity()).toEqual([
      'published news Hello',
      'published news Hello again',
      'unpublished news Hello again',
      'published news Hello again',
      'trashed news Hello again',
      'recovered news Hello again',
      'trashed news Hello again',
      'deleted news Hello again',
    ]);
  });

  test('says nothing about a draft that is thrown away', async () => {
    await saveDraft(0, 'Never mind');
    await change('discard_content_draft', 1);
    expect(await activity()).toEqual([]);
  });

  test('shows threads and categories, without a line for every thread of a renamed category', async () => {
    await db.query("insert into public.journey_categories (id, name, slug) values ($1, 'Robotics', 'robotics')", [
      CATEGORY,
    ]);
    await db.query(
      "insert into public.threads (id, title, slug, destination, category) values ($1, 'Karate', 'karate', 'journey', 'Robotics')",
      [THREAD],
    );
    await db.query("update public.threads set title = 'Karate', status = 'published' where id = $1", [THREAD]);
    await db.query("select public.rename_category($1, 'Building', 'building')", [CATEGORY]);
    await db.query("update public.threads set title = 'Judo', status = 'published' where id = $1", [THREAD]);
    await db.query('delete from public.threads where id = $1', [THREAD]);
    expect(await activity()).toEqual([
      'created category Robotics',
      'created thread Karate',
      'published thread Karate',
      'changed category Building',
      'changed thread Judo',
      'deleted thread Judo',
    ]);
  });

  test('shows settings and templates', async () => {
    await db.query("update public.site_settings set value = '{}' where name = 'pages'");
    await db.query(
      "insert into public.content_templates (id, kind, name, snapshot) values ($1, 'news', 'Week', '{}')",
      [TEMPLATE],
    );
    expect(await activity()).toEqual(['changed settings pages', 'created template Week']);
  });

  test('cannot be written or emptied by the owner', async () => {
    const insert = "insert into public.admin_activity (action, kind, title) values ('deleted', 'news', 'Fake')";
    expect(await errorCode(db, insert)).toBe('42501');
    expect(await errorCode(db, 'delete from public.admin_activity')).toBe('42501');
    expect(await errorCode(db, "update public.admin_activity set title = ''")).toBe('42501');
  });
});
