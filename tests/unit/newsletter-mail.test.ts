import { expect, test } from 'vitest';
import type { PublicUpdate } from '@/lib/public-updates';
import { writeLetter, writeNews } from '@/lib/server/newsletter-mail';

const update = (change: Partial<PublicUpdate> = {}): PublicUpdate => ({
  id: 'a',
  kind: 'news',
  isRelease: false,
  version: null,
  event: 'published',
  happenedAt: '2026-12-30T10:00:00Z',
  title: 'A new site',
  path: '/news/a-new-site',
  parent: null,
  summary: 'It is here.',
  image: null,
  ...change,
});

test('news has the title, the summary and the address of each item', () => {
  const release = update({
    isRelease: true,
    version: '1.2',
    title: 'Faster',
    summary: '',
    parent: { title: 'Robot', path: '/projects/robot' },
    path: '/projects/robot/devlog/faster',
  });
  expect(writeNews([update(), release])).toEqual({
    subject: 'A new site, and 1 more',
    body: 'A new site\nIt is here.\nhttp://localhost:3000/news/a-new-site\n\nRobot: Faster (1.2)\nhttp://localhost:3000/projects/robot/devlog/faster',
  });
  expect(writeNews([])).toBeNull();
});

test('a long title still fits in the subject', () => {
  expect(writeNews([update({ title: 'a'.repeat(300) })])?.subject).toHaveLength(150);
});

test('the letter shows addresses as links and everything else as text', () => {
  const body =
    'Hi <b>you</b>\nRead https://example.test/?a=1&b="2, then\n\njavascript:alert(1) https://example.test/end.';
  const { html, text, headers } = writeLetter({ subject: 'Hi', body, token: 'the-token' });
  expect(html).toContain('<p>Hi &lt;b&gt;you&lt;/b&gt;<br>Read <a href="https://example.test/?a=1&amp;b=">');
  expect(html).toContain('<a href="https://example.test/end">https://example.test/end</a>.</p>');
  expect(html).not.toContain('href="javascript');
  expect(text).toContain('/newsletter/leave?token=the-token');
  expect(headers['List-Unsubscribe']).toBe('<http://localhost:3000/api/newsletter/leave?token=the-token>');
});
