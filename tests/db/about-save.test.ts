import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { ADMIN, ADMIN_WITHOUT_MFA, VISITOR, actAs, connect, createAdmin, errorCode } from './support';

const SAVE = 'select public.save_about($1, $2::jsonb) as saved';
const first = {
  id: '11111111-1111-4111-8111-111111111111',
  label: 'Education',
  heading: 'Engineering',
  body: 'Saved body',
  media_reference: '/portrait.jpg',
  media_alt: 'Portrait',
  media_position: 'left',
  media_shape: 'portrait',
  meta: '',
};
const second = { ...first, id: '22222222-2222-4222-8222-222222222222', heading: 'Second' };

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

async function save(intro: string, sections: object[] | null) {
  const { rows } = await client.query(SAVE, [intro, sections && JSON.stringify(sections)]);
  return rows[0].saved;
}

test('saves the introduction and sections in order and keeps section ids', async () => {
  await save('  First  ', [first]);
  const saved = await save('Second intro', [{ ...first, heading: 'Edited' }, second]);
  expect(saved.record.intro).toBe('Second intro');
  expect(saved.sections.map((s: typeof first & { sort_order: number }) => [s.id, s.heading, s.sort_order])).toEqual([
    [first.id, 'Edited', 0],
    [second.id, 'Second', 1],
  ]);
});

test('null sections are left alone and missing sections are removed', async () => {
  await save('Intro', [first, second]);
  expect((await save('Intro only', null)).sections).toHaveLength(2);
  expect((await save('Intro only', [second])).sections).toHaveLength(1);
});

test('an invalid section leaves everything unchanged', async () => {
  await save('Kept', [first]);
  const code = await errorCode(client, SAVE, [
    'Lost',
    JSON.stringify([
      { ...first, body: 'Lost' },
      { ...second, media_shape: 'invalid' },
    ]),
  ]);
  expect(code).toBe('23514');
  const { rows } = await client.query(
    'select intro, (select body from about_sections where id = $1) as body from about_content',
    [first.id],
  );
  expect(rows).toEqual([{ intro: 'Kept', body: 'Saved body' }]);
});

test('a save from an older version of the page is refused', async () => {
  const VERSIONED = 'select public.save_about_version($1, $2::jsonb, $3) as saved';
  const { updated_at: version } = (await save('Newest', [first])).record;
  const old = ['Older', '[]', '2020-01-01T00:00:00Z'];
  expect(await errorCode(client, VERSIONED, old)).toBe('CV409');
  expect((await client.query(VERSIONED, ['Edited', '[]', version])).rows[0].saved).toMatchObject({
    record: { intro: 'Edited' },
    sections: [],
  });
});

test.each([
  ['a visitor', VISITOR],
  ['an admin without MFA', ADMIN_WITHOUT_MFA],
])('%s cannot save', async (_, caller) => {
  await actAs(client, caller);
  expect(await errorCode(client, SAVE, ['Intro', null])).toBe('42501');
});
