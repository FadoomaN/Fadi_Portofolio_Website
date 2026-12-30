import { expect, test } from 'vitest';
import { writeFeed } from '@/lib/feed';
import type { PublicUpdate } from '@/lib/public-updates';

const update: PublicUpdate = {
  id: '11111111-1111-4111-8111-111111111111',
  kind: 'devlog',
  isRelease: true,
  version: '2.0',
  event: 'published',
  happenedAt: '2026-02-01T11:00:00+00:00',
  title: 'Arms & <legs>',
  path: '/projects/robot/devlog/arms',
  parent: { title: 'Robot', path: '/projects/robot' },
  summary: 'It "walks"\u0000 now',
  image: null,
};
const site = { title: 'Fadi', description: 'News' };

test('a release is named with its project and version, and nothing in a text can break the feed', () => {
  const feed = writeFeed(site, [update]);
  expect(feed).toContain('<title>Robot: Arms &amp; &lt;legs&gt; (2.0)</title>');
  expect(feed).toContain('<link>http://localhost:3000/projects/robot/devlog/arms</link>');
  expect(feed).toContain('<description>It &quot;walks&quot; now</description>');
  expect(feed).toContain('<pubDate>Sun, 01 Feb 2026 11:00:00 GMT</pubDate>');
});

test('an item that is shared again is a new entry for the reader', () => {
  const guidOf = (happenedAt: string) => /<guid.*<\/guid>/.exec(writeFeed(site, [{ ...update, happenedAt }]))?.[0];
  expect(guidOf('2026-03-01T11:00:00Z')).not.toBe(guidOf(update.happenedAt));
});
