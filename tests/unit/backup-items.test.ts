import { describe, expect, test } from 'vitest';
import { backupItems } from '@/lib/server/backup-items';

const EMPTY = {
  content_items: [],
  manual_news: [],
  project_blocks: [],
  project_dev_logs: [],
  project_devlog_blocks: [],
  thread_entries: [],
  thread_media: [],
  thread_subthreads: [],
  threads: [],
};
const post = { id: 'n1', title: 'Live title', slug: 'post', summary: '', body: 'Hello', status: 'published' };
const draft = { title: 'Draft title', slug: 'post', summary: '', cover: null, body: { type: 'doc' }, fields: {} };

describe('the items in the export', () => {
  test('hold the draft when there is one, and what is public otherwise', () => {
    const other = { ...post, id: 'n2', title: 'Other' };
    const items = backupItems({
      ...EMPTY,
      manual_news: [post, other],
      content_items: [
        { id: 'n1', kind: 'news', draft, trashed_at: null },
        { id: 'n3', kind: 'news', draft: { ...draft, title: 'Never public' }, trashed_at: null },
      ],
    });
    expect(items.map(({ id, isPublic, snapshot }) => [id, isPublic, snapshot.title])).toEqual([
      ['n1', true, 'Draft title'],
      ['n2', true, 'Other'],
      ['n3', false, 'Never public'],
    ]);
  });

  test('leave out the trash, and items that an earlier editor deleted', () => {
    const items = backupItems({
      ...EMPTY,
      manual_news: [post],
      content_items: [
        { id: 'n1', kind: 'news', draft, trashed_at: '2026-12-30T00:00:00Z' },
        { id: 'n2', kind: 'news', draft: null, trashed_at: null },
      ],
    });
    expect(items).toEqual([]);
  });

  test('keep the text of a story with the pictures beside it', () => {
    const [story] = backupItems({
      ...EMPTY,
      thread_subthreads: [{ id: 's1', thread_id: 't1', title: 'Story', slug: 'story', status: 'published' }],
      thread_entries: [{ id: 'e1', subthread_id: 's1', content: 'My words', published_on: '2026-01-02' }],
      thread_media: [
        { entry_id: 'e1', media_type: 'image', media_reference: '/one.jpg', media_alt: '', caption: '', sort_order: 0 },
        { entry_id: 'e2', media_type: 'image', media_reference: '/two.jpg', media_alt: '', caption: '', sort_order: 0 },
      ],
    });
    expect(story).toMatchObject({ kind: 'journey', id: 's1', isPublic: true });
    expect(story.snapshot.fields).toMatchObject({ threadId: 't1', publishedOn: '2026-01-02' });
    expect(JSON.stringify(story.snapshot.body)).toMatch(/one\.jpg.*My words/);
    expect(JSON.stringify(story.snapshot.body)).not.toContain('two.jpg');
  });

  test('keep the blocks of a project in their order, and leave journey threads out', () => {
    const block = (text: string, sort_order: number) => ({
      project_id: 'p1',
      type: 'text',
      data: { text },
      sort_order,
    });
    const items = backupItems({
      ...EMPTY,
      threads: [
        { id: 'p1', destination: 'projects', title: 'Robot', slug: 'robot', status: 'archived' },
        { id: 't1', destination: 'journey', title: 'Judo', slug: 'judo', status: 'published' },
      ],
      project_blocks: [block('Second', 1), block('First', 0)],
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: 'project', id: 'p1', isPublic: false });
    expect(JSON.stringify(items[0].snapshot.body)).toMatch(/First.*Second/);
  });
});
