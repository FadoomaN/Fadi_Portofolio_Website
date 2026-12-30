import { expect, test } from 'vitest';
import { emptyHeadings } from '@/app/admin/content/empty-headings';
import { outlineBody } from '@/app/admin/content/log-outlines';

const heading = (text: string, level = 2) => ({
  type: 'heading',
  attrs: { level },
  content: [{ type: 'text', text }],
});
const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const doc = (...content: ReturnType<typeof heading | typeof paragraph>[]) => ({ type: 'doc' as const, content });

test('finds the headings of an outline that was not filled in', () => {
  expect(emptyHeadings(outlineBody(['The question', 'Why']))).toEqual(['The question', 'Why']);
});

test('leaves out headings with text, a picture or a smaller heading under them', () => {
  const picture = { type: 'image', attrs: { src: '/board.png' } };
  const { content } = doc(heading('Why'), paragraph('Because.'), heading('How'));
  expect(emptyHeadings({ type: 'doc', content: [...content, picture] })).toEqual([]);
  expect(emptyHeadings(doc(heading('How'), heading('The case', 3), paragraph('Wood.'), heading('Next')))).toEqual([
    'Next',
  ]);
});
