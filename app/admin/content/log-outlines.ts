import type { RichTextDocument } from '@/lib/rich-text';

/** Headings to fill in, for one kind of dev log. */
export type Outline = { name: string; tag: string; headings: string[] };

export const LOG_OUTLINES: Outline[] = [
  { name: 'Something I built', tag: 'Build', headings: ['What I built', 'How it works', 'What comes next'] },
  { name: 'A decision', tag: 'Decision', headings: ['The question', 'What I chose', 'Why', 'What it costs'] },
  {
    name: 'A failure',
    tag: 'Failure',
    headings: ['What happened', 'Why it happened', 'How I fixed it', 'What I learned'],
  },
  {
    name: 'A measurement',
    tag: 'Measurement',
    headings: ['What I measured', 'How I measured it', 'Before and after', 'What it means'],
  },
];

export const outlineBody = (headings: string[]): RichTextDocument => ({
  type: 'doc',
  content: headings.flatMap((text) => [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] },
    { type: 'paragraph' },
  ]),
});

/** Nothing is written yet, so an outline replaces nothing. */
export const isBlank = ({ content }: RichTextDocument) =>
  content.every(({ type, content: inside }) => type === 'paragraph' && !inside?.length);
