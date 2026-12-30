import { expect, test } from 'vitest';
import { blankSnapshot, copyOf } from '@/app/admin/content/content-kinds';
import { snapshotFrom } from '@/app/admin/content/template-api';

const project = {
  ...blankSnapshot('project'),
  title: 'Old radio',
  slug: 'the-first-radio',
  summary: 'A summary',
  fields: {
    startedOn: '2020-01-01',
    featured: true,
    stage: 'building',
    shareTitle: 'Old search title',
    shareDescription: 'Old search description',
  },
};

test('a copy leaves out what was chosen for the first item alone', () => {
  expect(copyOf('project', project, 'Old radio (copy)')).toMatchObject({
    title: 'Old radio (copy)',
    slug: 'old-radio-copy',
    summary: 'A summary',
    fields: { startedOn: '2020-01-01', featured: false, stage: 'building' },
  });
  expect(Object.keys(copyOf('project', project, 'New').fields)).not.toContain('shareTitle');
  expect(project.fields.shareTitle).toBe('Old search title');
});

test('a copied release has no version and no changes, because each release has its own', () => {
  const release = {
    ...project,
    fields: { kind: 'release', version: '1.2.0', changes: [{ type: 'added', text: 'A bell' }] },
  };
  expect(copyOf('devlog', release, 'New').fields).toEqual({ kind: 'release' });
});

test('an item from a template is a copy that starts today', () => {
  const { slug, fields } = snapshotFrom({ kind: 'project', snapshot: project });
  expect(slug).toBe('old-radio');
  expect(fields.featured).toBe(false);
  expect(Object.keys(fields)).not.toContain('shareDescription');
  expect(fields.startedOn).not.toBe('2020-01-01');
});
