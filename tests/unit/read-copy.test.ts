import { expect, test } from 'vitest';
import { blankSnapshot } from '@/app/admin/content/content-kinds';
import { readCopy } from '@/app/admin/restore/read-copy';
import { isSame } from '@/app/admin/restore/restore-item';

const id = (digit: number) => `10000000-0000-4000-8000-00000000000${digit}`;
const item = (kind: string, digit: number) => ({
  kind,
  id: id(digit),
  isPublic: true,
  snapshot: { ...blankSnapshot('news'), title: 'Something' },
});

test('dev logs come after the projects they belong to', () => {
  const copy = readCopy(JSON.stringify({ exportedAt: '2026-12-30', items: [item('devlog', 1), item('project', 2)] }));
  expect(copy.items.map(({ kind }) => kind)).toEqual(['project', 'devlog']);
});

test('a file that is not a copy is refused', () => {
  const files = ['not json', 'null', '{}', { items: [{}] }, { items: [item('page', 1)] }].map((file) =>
    typeof file === 'string' ? file : JSON.stringify(file),
  );
  const strangeId = JSON.stringify({ items: [{ ...item('news', 1), id: '../../categories' }] });
  for (const file of [...files, strangeId]) expect(() => readCopy(file)).toThrow('not a copy');
});

test('the order of the fields makes no difference', () => {
  const { title, ...rest } = item('news', 1).snapshot;
  expect(isSame({ title, ...rest }, { ...rest, title })).toBe(true);
  expect(isSame({ title, ...rest }, { ...rest, title: 'Something else' })).toBe(false);
});

test('a date that cannot be read is left out', () => {
  const dateOf = (exportedAt: unknown) => readCopy(JSON.stringify({ exportedAt, items: [] })).exportedAt;
  expect(dateOf('2026-12-30T12:00:00Z')).toBe('2026-12-30T12:00:00Z');
  for (const unreadable of ['garbage', {}, 5, null]) expect(dateOf(unreadable)).toBe('');
});
