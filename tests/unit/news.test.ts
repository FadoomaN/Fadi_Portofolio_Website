import { expect, test } from 'vitest';
import { newsText } from '@/lib/news';

const document = (text: string) => ({
  type: 'doc' as const,
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

test.each([
  ['the summary', { summary: 'Short', body: 'Old', document: document('New') }, 'Short'],
  ['the published text', { summary: '', body: 'Old', document: document('New') }, 'New'],
  [
    'formatted text from the earlier editor',
    { summary: '', body: JSON.stringify(document('Formatted')), document: null },
    'Formatted',
  ],
  ['plain text', { summary: '', body: 'Plain', document: null }, 'Plain'],
])('a post is described by %s', (_, post, expected) => {
  expect(newsText(post)).toBe(expected);
});
