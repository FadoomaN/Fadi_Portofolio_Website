import { describe, expect, test } from 'vitest';
import { completeMenu, namedPages, type MenuItem } from '@/lib/menu';
import { readMenu } from '@/lib/server/menu-input';

const contact: MenuItem = { page: 'contact', label: 'Say hello', visible: true };
const home: MenuItem = { page: 'home', label: '', visible: true };
const news: MenuItem = { page: 'news', label: '', visible: true };

const labels = (chosen: MenuItem[]) =>
  namedPages(chosen)
    .filter(({ visible }) => visible)
    .map(({ label }) => label);

describe('the menu of the website', () => {
  test("is the site's own until the owner changes it", () => {
    expect(labels([])).toEqual(['Home', 'About', 'Journey', 'Projects', 'Experience', 'Contact']);
  });

  test("has the owner's order and names first, and the other pages after them", () => {
    expect(namedPages([contact, home]).slice(0, 2)).toEqual([
      { href: '/contact', label: 'Say hello', visible: true },
      { href: '/', label: 'Home', visible: true },
    ]);
    expect(labels([contact, home]).slice(2)).toEqual(['About', 'Journey', 'Projects', 'Experience']);
  });

  test('can hide a page, and show one that the site hides', () => {
    expect(labels([{ ...home, visible: false }, news])).toEqual([
      'News',
      'About',
      'Journey',
      'Projects',
      'Experience',
      'Contact',
    ]);
  });

  test('ignores a stored page that the site no longer has', () => {
    const removed = { page: 'shop', label: 'Shop', visible: true } as unknown as MenuItem;
    expect(completeMenu([removed, home])[0]).toEqual(home);
    expect(completeMenu([removed])).toHaveLength(7);
  });

  test('is saved without spaces around the names', () => {
    expect(readMenu({ items: [{ ...contact, label: ' Say hello ' }] })).toEqual({ items: [contact] });
    expect(readMenu({ items: [] })).toEqual({ items: [] });
  });

  test.each([
    ['no list', undefined],
    ['something that is not a page', [null]],
    ['a page that does not exist', [{ ...home, page: 'shop' }]],
    ['a page twice', [home, home]],
    ['a name that is too long', [{ ...home, label: 'a'.repeat(17) }]],
    ['a name that is not text', [{ ...home, label: 5 }]],
    ['a missing choice of shown or not', [{ page: 'home', label: '' }]],
    ['a menu without any page', completeMenu([]).map((item) => ({ ...item, visible: false }))],
  ])('refuses %s', (_, items) => {
    expect(() => readMenu({ items })).toThrow(expect.objectContaining({ field: 'items' }));
  });
});
