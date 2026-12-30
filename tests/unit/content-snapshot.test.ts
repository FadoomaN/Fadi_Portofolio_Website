import { describe, expect, test } from 'vitest';
import { InputError } from '@/lib/input-error';
import { fromLiveRow, readSnapshot, toLiveFields, type Snapshot } from '@/lib/server/content-snapshot';

const id = '11111111-1111-4111-8111-111111111111';
const body = { type: 'doc' as const, content: [] };
const project: Snapshot = {
  title: 'Robot',
  slug: 'robot',
  summary: 'A robot',
  cover: { src: '/robot.png', alt: 'Robot arm', focalX: 0, focalY: 100 },
  body,
  fields: { domain: 'Embedded', version: '1.0', startedOn: '2026-01-31', tags: ['C'], repository: 'owner/robot' },
};
const fieldOf = (run: () => unknown) => {
  try {
    run();
  } catch (reason) {
    return reason instanceof InputError ? reason.field : reason;
  }
  return 'nothing thrown';
};

describe('drafts', () => {
  test('may be empty', () => {
    expect(readSnapshot('project', { body })).toEqual({
      title: '',
      slug: '',
      summary: '',
      cover: null,
      body,
      fields: {},
    });
  });

  test.each([
    ['an unknown field', 'project', { body, fields: { owner: 'x' } }],
    ['a nested field', 'project', { body, fields: { tags: [{}] } }],
    ['an unsafe cover', 'news', { body, cover: { src: 'javascript:alert(1)' } }],
    ['a cover on a dev log', 'devlog', { body, cover: { src: '/a.png' } }],
    ['no text document', 'news', {}],
  ] as const)('refuse %s', (_, kind, value) => {
    expect(() => readSnapshot(kind, value)).toThrow(InputError);
  });
});

describe('publishing', () => {
  test('converts a project to its columns', () => {
    expect(toLiveFields('project', id, project)).toMatchObject({
      title: 'Robot',
      slug: 'robot',
      description: 'A robot',
      category: 'Embedded',
      cover_media_reference: '/robot.png',
      cover_alt: 'Robot arm',
      cover_position_x: 0,
      cover_position_y: 100,
      github_url: 'https://github.com/owner/robot',
      project_license: null,
      project_progress: null,
      featured: false,
      sort_order: 0,
    });
  });

  test.each(['domain', 'startedOn', 'tags'])('names the missing field: %s', (name) => {
    expect(
      fieldOf(() => toLiveFields('project', id, { ...project, fields: { ...project.fields, [name]: null } })),
    ).toBe(name);
  });

  test('names everything that is missing at once', () => {
    const empty = { ...project, summary: '', fields: {} };
    expect(() => toLiveFields('project', id, empty)).toThrow(
      'Before publishing, add a summary, an area, the date it started and at least one technology.',
    );
    expect(fieldOf(() => toLiveFields('project', id, empty))).toBe('summary');
  });

  test('names the field with a bad value', () => {
    expect(fieldOf(() => toLiveFields('project', id, { ...project, slug: 'Bad slug' }))).toBe('slug');
    expect(fieldOf(() => toLiveFields('project', id, { ...project, title: '' }))).toBe('title');
    expect(fieldOf(() => toLiveFields('devlog', id, { ...project, cover: null, fields: {} }))).toBe('projectId');
    expect(fieldOf(() => toLiveFields('devlog', id, { ...project, cover: null, fields: { projectId: id } }))).toBe(
      'entryDate',
    );
    expect(fieldOf(() => toLiveFields('news', id, { ...project, title: 'A', fields: {} }))).toBe('title');
  });
});

test('a published project opens in the editor as it was', () => {
  const row = { ...toLiveFields('project', id, project), document: body };
  const { fields, ...rest } = fromLiveRow('project', row, []);
  expect(rest).toEqual({ title: 'Robot', slug: 'robot', summary: 'A robot', cover: project.cover, body });
  expect(fields).toMatchObject(project.fields);
  expect(readSnapshot('project', { ...rest, fields })).toEqual({ ...rest, fields });
});

test('a published story opens in the editor as it was', () => {
  const story: Snapshot = {
    ...project,
    fields: {
      threadId: id,
      publishedOn: '2026-03-01',
      commentsEnabled: false,
      sortOrder: 2,
      shareTitle: 'Read this',
      shareDescription: '',
    },
  };
  const { published_on, comments_enabled, ...row } = toLiveFields('journey', id, story);
  expect(
    fromLiveRow('journey', { ...row, thread_entries: [{ published_on, comments_enabled, document: body }] }, []),
  ).toEqual(story);
  expect(fieldOf(() => toLiveFields('journey', id, { ...story, fields: { threadId: id } }))).toBe('publishedOn');
  expect(fieldOf(() => toLiveFields('journey', id, { ...story, fields: {} }))).toBe('threadId');
});

test('every kind can have its own title and description for sharing', () => {
  const sharing = { shareTitle: ' My robot ', shareDescription: 'How it was built' };
  expect(toLiveFields('news', id, { ...project, fields: sharing })).toMatchObject({
    share_title: 'My robot',
    share_description: 'How it was built',
  });
  expect(toLiveFields('news', id, { ...project, fields: {} })).toMatchObject({
    share_title: '',
    share_description: '',
  });
  const tooLong = { ...project, fields: { shareTitle: 'a'.repeat(71) } };
  expect(fieldOf(() => toLiveFields('news', id, tooLong))).toBe('shareTitle');
});

test('a story from the earlier editor opens with its image before the text', () => {
  const media = { media_type: 'image', media_reference: '/a.jpg', media_alt: 'A', caption: '', sort_order: 0 };
  const opened = fromLiveRow(
    'journey',
    { title: 'A', thread_id: id, sort_order: 0, thread_entries: [{ content: 'one', thread_media: [media] }] },
    [],
  );
  expect(opened.body.content).toMatchObject([
    { type: 'image', attrs: { src: '/a.jpg', alt: 'A' } },
    { type: 'paragraph' },
  ]);
  expect(readSnapshot('journey', opened).body.content).toHaveLength(2);
});

test('News written in the earlier editor opens with its text', () => {
  const rich = JSON.stringify({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Rich' }] }],
  });
  expect(fromLiveRow('news', { title: 'A', body: rich }, []).body.content).toHaveLength(1);
  expect(fromLiveRow('news', { title: 'A', body: 'one\n\ntwo' }, []).body.content).toHaveLength(2);
});
