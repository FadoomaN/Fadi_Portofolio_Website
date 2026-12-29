import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { ADMIN, ADMIN_WITHOUT_MFA, VISITOR, actAs, actAsOwner, connect, createAdmin, errorCode } from './support';

const SAVE_PROJECT = 'select public.save_project($1, $2::jsonb, $3::jsonb) as saved';
const SAVE_LOG = 'select public.save_project_dev_log($1, $2, $3::jsonb, $4::jsonb) as saved';
const text = (value: string) => ({ type: 'text', data: { text: value } });
const invalidBlock = { type: 'not-a-block', data: {} };
const publishable = {
  status: 'published',
  description: 'A robot',
  category: 'Embedded',
  tags: ['C', 'STM32'],
  project_version: '1.0',
  project_started_on: '2026-01-31',
};

let client: pg.Client;
beforeAll(async () => {
  client = await connect();
});
afterAll(() => client.end());
beforeEach(async () => {
  await client.query('begin');
  await createAdmin(client);
  await actAs(client, ADMIN);
});
afterEach(() => client.query('rollback'));

async function saveProject(id: string | null, fields: object, blocks: object[] | null = null) {
  const { rows } = await client.query(SAVE_PROJECT, [id, fields, blocks && JSON.stringify(blocks)]);
  return rows[0].saved;
}
async function saveLog(id: string | null, projectId: string, fields: object, blocks: object[] | null = null) {
  const { rows } = await client.query(SAVE_LOG, [id, projectId, fields, blocks && JSON.stringify(blocks)]);
  return rows[0].saved;
}
async function projectTexts(id: string) {
  const { rows } = await client.query(
    "select data->>'text' as text from project_blocks where project_id = $1 order by sort_order",
    [id],
  );
  return rows.map((row) => row.text);
}
const createProject = () => saveProject(null, { title: 'Robot', slug: 'robot' }, [text('one'), text('two')]);

describe('save_project', () => {
  test('creates a draft with its blocks in order', async () => {
    const project = await createProject();
    expect(project).toMatchObject({
      title: 'Robot',
      status: 'draft',
      destination: 'projects',
      created_by: ADMIN.userId,
    });
    expect(await projectTexts(project.id)).toEqual(['one', 'two']);
  });

  test('fields and blocks that are not sent keep their value', async () => {
    const { id } = await createProject();
    await saveProject(id, {
      project_license: 'MIT',
      project_team: 'Two people',
      live_url: 'https://example.com',
      featured: true,
      sort_order: 4,
    });
    const saved = await saveProject(id, { title: 'Robot arm' });
    expect(saved).toMatchObject({
      title: 'Robot arm',
      slug: 'robot',
      project_license: 'MIT',
      project_team: 'Two people',
      live_url: 'https://example.com',
      featured: true,
      sort_order: 4,
    });
    expect(await projectTexts(id)).toEqual(['one', 'two']);
  });

  test('a field sent as null is cleared and an empty block list removes all blocks', async () => {
    const { id } = await createProject();
    await saveProject(id, { project_license: 'MIT' });
    expect((await saveProject(id, { project_license: null }, [])).project_license).toBeNull();
    expect(await projectTexts(id)).toEqual([]);
  });

  test('a failure while saving blocks leaves the project and its blocks unchanged', async () => {
    const { id } = await createProject();
    const code = await errorCode(client, SAVE_PROJECT, [
      id,
      { title: 'Lost' },
      JSON.stringify([text('lost'), invalidBlock]),
    ]);
    expect(code).toBe('23514');
    expect((await client.query('select title from threads where id = $1', [id])).rows).toEqual([{ title: 'Robot' }]);
    expect(await projectTexts(id)).toEqual(['one', 'two']);
  });

  test('publishing needs the public details; archiving does not', async () => {
    const { id } = await createProject();
    expect(await errorCode(client, SAVE_PROJECT, [id, { status: 'published' }, null])).toBe('22023');
    expect((await saveProject(id, publishable)).status).toBe('published');
    expect((await saveProject(id, { status: 'archived', description: '' })).status).toBe('archived');
  });

  test('protected columns cannot be changed', async () => {
    const { id } = await createProject();
    const other = await saveProject(null, { title: 'Other', slug: 'other' });
    const saved = await saveProject(id, { id: other.id, destination: 'journey', created_by: null, title: 'Robot 2' });
    expect(saved).toMatchObject({ id, destination: 'projects', created_by: ADMIN.userId, title: 'Robot 2' });
    expect((await client.query('select title from threads where id = $1', [other.id])).rows).toEqual([
      { title: 'Other' },
    ]);
  });

  test('a Journey thread or a missing project is not found', async () => {
    await actAsOwner(client);
    const { rows } = await client.query(
      "insert into threads (title, slug, destination) values ('Trip', 'trip', 'journey') returning id",
    );
    await actAs(client, ADMIN);
    expect(await errorCode(client, SAVE_PROJECT, [rows[0].id, { title: 'Changed' }, null])).toBe('P0002');
  });

  test('a used address is refused', async () => {
    await createProject();
    expect(await errorCode(client, SAVE_PROJECT, [null, { title: 'Copy', slug: 'robot' }, null])).toBe('23505');
  });
});

describe('save_project_dev_log', () => {
  test('creates, partly edits and reorders a dev log', async () => {
    const { id: projectId } = await createProject();
    const log = await saveLog(null, projectId, { title: 'First run', slug: 'first-run', summary: 'It moves' }, [
      text('a'),
      text('b'),
    ]);
    const saved = await saveLog(log.id, projectId, { title: 'Second run' }, [text('b'), text('a')]);
    expect(saved).toMatchObject({ id: log.id, title: 'Second run', slug: 'first-run', summary: 'It moves' });
    expect(saved.blocks.map((block: { data: { text: string } }) => block.data.text)).toEqual(['b', 'a']);
  });

  test('a failure while saving blocks leaves the dev log unchanged', async () => {
    const { id: projectId } = await createProject();
    const log = await saveLog(null, projectId, { title: 'First run', slug: 'first-run' }, [text('kept')]);
    expect(
      await errorCode(client, SAVE_LOG, [log.id, projectId, { title: 'Lost' }, JSON.stringify([invalidBlock])]),
    ).toBe('23514');
    const { blocks, title } = await saveLog(log.id, projectId, {});
    expect([title, blocks.length, blocks[0].data.text]).toEqual(['First run', 1, 'kept']);
  });

  test('a dev log cannot be saved through another project', async () => {
    const { id: projectId } = await createProject();
    const other = await saveProject(null, { title: 'Other', slug: 'other' });
    const log = await saveLog(null, projectId, { title: 'First run', slug: 'first-run' });
    expect(await errorCode(client, SAVE_LOG, [log.id, other.id, { title: 'Moved' }, null])).toBe('P0002');
  });
});

test.each([
  ['a visitor', VISITOR],
  ['an admin without MFA', ADMIN_WITHOUT_MFA],
])('%s cannot save', async (_, caller) => {
  const { id } = await createProject();
  await actAs(client, caller);
  expect(await errorCode(client, SAVE_PROJECT, [id, { title: 'Changed' }, null])).toBe('42501');
  expect(await errorCode(client, SAVE_LOG, [null, id, { title: 'New', slug: 'new' }, null])).toBe('42501');
});
