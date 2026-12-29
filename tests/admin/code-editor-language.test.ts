import type { Language } from '@codemirror/language';
import { highlightTree, tagHighlighter, tags } from '@lezer/highlight';
import { expect, test } from 'vitest';
import { languageExtension } from '@/app/admin/code-editor-codemirror';

test.each(['csharp', 'c#'])('%s highlights the keywords of C#', (language) => {
  const code = 'foreach (var x in y) { }';
  const { parser } = languageExtension(language) as Language;
  const keywords: string[] = [];
  highlightTree(parser.parse(code), tagHighlighter([{ tag: tags.keyword, class: 'keyword' }]), (from, to) =>
    keywords.push(code.slice(from, to)),
  );
  // C++ has neither of these words.
  expect(keywords).toEqual(expect.arrayContaining(['foreach', 'in']));
});
