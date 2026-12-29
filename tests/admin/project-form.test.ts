import { expect, test } from 'vitest';
import { blankProject, devLogToForm, missingForPublishing, projectBody } from '@/app/admin/projects/project-form';
import type { DevLogEntry } from '@/lib/projects';

test('publishing names every missing field and empty block', () => {
  const form = { ...blankProject(), title: 'Rover', slug: 'rover', version: '1.0', domain: 'Robotics', startedOn: '2026-01-01', tags: 'C' };
  expect(missingForPublishing(form)).toEqual(['a description']);
  const blocks = [
    { type: 'text' as const, sort_order: 0, data: {} },
    { type: 'code' as const, sort_order: 1, data: { code: ' ' } },
    { type: 'image' as const, sort_order: 2, data: { mediaReference: '' } },
  ];
  expect(missingForPublishing({ ...form, description: 'x', blocks })).toEqual(['code in block 2', 'an image in block 3']);
});

test('a project is sent with separate tags and blocks in their order', () => {
  const blocks = [{ type: 'divider' as const, sort_order: 5, data: {} }, { type: 'text' as const, sort_order: 2, data: {} }];
  const body = projectBody({ ...blankProject(), tags: 'C, STM32, ', blocks }, 'p1');
  expect(body.tags).toEqual(['C', 'STM32']);
  expect(body.blocks.map((block) => block.sort_order)).toEqual([0, 1]);
});

test('an old dev log without blocks opens with its text', () => {
  const form = devLogToForm({ id: 'l1', title: '', slug: '', content: 'Old text', summary: '', entry_date: '2026-01-01', status: 'draft' } as DevLogEntry);
  expect(form.blocks).toEqual([{ type: 'text', sort_order: 0, data: { text: 'Old text' } }]);
});
