import type { RichTextDocument, RichTextNode } from '@/lib/rich-text';

const textOf = (node: RichTextNode): string => node.text ?? (node.content ?? []).map(textOf).join('');
const isEmptyParagraph = (node: RichTextNode) => node.type === 'paragraph' && !node.content?.length;
const levelOf = (node: RichTextNode) => Number(node.attrs?.level ?? 0);

/** Headings with nothing under them, such as the ones of an outline that were not filled in. */
export function emptyHeadings({ content }: RichTextDocument) {
  const written = content.filter((node) => !isEmptyParagraph(node));
  return written
    .filter((node, index) => {
      if (node.type !== 'heading') return false;
      const next = written[index + 1];
      // A smaller heading belongs to this one.
      return !next || (next.type === 'heading' && levelOf(next) <= levelOf(node));
    })
    .map(textOf)
    .filter(Boolean);
}
