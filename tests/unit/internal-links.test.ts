import { expect, test } from 'vitest';
import { addressOf, findBrokenLinks, type Page } from '@/lib/server/internal-links';

const link = (href: string) => ({ type: 'text', text: 'here', marks: [{ type: 'link', attrs: { href } }] });
const page = (content: unknown, address: string | null = '/news/post'): Page => ({
  kind: 'news',
  id: '1',
  title: 'Post',
  address,
  content,
});
const broken = (...hrefs: string[]) =>
  findBrokenLinks([page({ document: hrefs.map(link) })], ['/news/earlier']).map(({ href }) => href);

test('finds links to pages that do not exist', () => {
  expect(broken('/news/gone', 'https://fadialhazim.com/projects/gone', 'https://www.fadialhazim.com/nothing/')).toEqual(
    ['/news/gone', 'https://fadialhazim.com/projects/gone', 'https://www.fadialhazim.com/nothing/'],
  );
});

test('accepts sections, published pages, earlier addresses, files and other sites', () => {
  expect(
    broken(
      '/',
      '/about',
      '/journey?category=x',
      '/news/post#part',
      'https://fadialhazim.com/news/post/',
      '/news/earlier',
      '/portrait.jpg',
      'https://example.com/gone',
      '//example.com/gone',
      'https://admin.fadialhazim.com/x',
      'mailto:someone@example.test',
      '/ is a sign',
    ),
  ).toEqual([]);
});

test('reads formatted text that is stored in a string', () => {
  expect(findBrokenLinks([page({ body: JSON.stringify({ type: 'doc', content: [link('/gone')] }) })], [])).toEqual([
    { kind: 'news', id: '1', title: 'Post', href: '/gone' },
  ]);
});

test('leaves out a page that visitors cannot open', () => {
  expect(addressOf('devlog', 'log')).toBeNull();
  expect(findBrokenLinks([page(link('/gone'), null)], [])).toEqual([]);
});
