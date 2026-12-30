import { describe, expect, test } from 'vitest';
import { readDevLogInput, readProjectInput } from '@/lib/server/project-input';

const id = '11111111-1111-4111-8111-111111111111';
const sent = (fields: object) => JSON.parse(JSON.stringify(fields));

describe('readProjectInput', () => {
  test('fields that were not sent are left out, so the database keeps them', () => {
    const { fields } = readProjectInput({ id, title: ' Robot ', version: '' });
    expect(sent(fields)).toEqual({ title: 'Robot', project_version: null });
  });

  test('converts a complete editor form', () => {
    const { fields } = readProjectInput({
      id: '',
      title: 'Robot',
      slug: 'robot',
      status: 'archived',
      tags: ['C', ' '],
      progress: '40',
      repository: 'owner/robot',
      startedOn: '2026-01-31',
      coverPositionX: 0,
      coverPositionY: 100,
    });
    expect(fields).toMatchObject({
      status: 'archived',
      tags: ['C'],
      project_progress: 40,
      project_repository: 'owner/robot',
      github_url: 'https://github.com/owner/robot',
      project_started_on: '2026-01-31',
      cover_position_x: 0,
    });
  });

  test('clearing the repository clears its link', () => {
    expect(readProjectInput({ id, repository: '' }).fields).toMatchObject({
      project_repository: null,
      github_url: null,
    });
  });

  test('the stage can be set and cleared', () => {
    expect(readProjectInput({ id, stage: 'building' }).fields).toMatchObject({ project_stage: 'building' });
    expect(readProjectInput({ id, stage: null }).fields).toMatchObject({ project_stage: null });
  });

  test.each([
    ['no title on a new project', { slug: 'robot' }, 'Title is required.'],
    ['an emptied title', { id, title: ' ' }, 'Title is required.'],
    ['a bad slug', { id, slug: 'Robot!' }, 'A valid URL slug is required.'],
    ['an unknown status', { id, status: 'hidden' }, 'Choose a valid status.'],
    ['text that is too long', { id, description: 'a'.repeat(1001) }, 'Description can be up to 1,000 characters.'],
    ['an impossible date', { id, startedOn: '2026-02-31' }, 'Started date must be a valid date.'],
    ['an unknown stage', { id, stage: 'secret' }, 'Choose a valid stage.'],
    ['too much progress', { id, progress: 101 }, 'Progress must be a whole number between 0 and 100.'],
    ['an unsafe live link', { id, liveUrl: 'javascript:alert(1)' }, 'Live site must be a full https:// address.'],
  ])('refuses %s', (_, body, message) => {
    expect(() => readProjectInput(body)).toThrow(message);
  });
});

test('readDevLogInput needs a saved project and a date that is not empty', () => {
  const log = { projectId: id, title: 'First run', slug: 'first-run' };
  expect(sent(readDevLogInput(log).fields)).toEqual({ title: 'First run', slug: 'first-run' });
  expect(() => readDevLogInput({ ...log, projectId: '' })).toThrow('Save the project');
  expect(() => readDevLogInput({ ...log, entryDate: '' })).toThrow('Date is required.');
});
