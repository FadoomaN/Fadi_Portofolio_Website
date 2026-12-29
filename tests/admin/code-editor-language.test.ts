import { expect, test } from 'vitest';
import { languageExtension } from '@/app/admin/code-editor-codemirror';

test.each(['csharp', 'c#'])('%s does not use C++ syntax highlighting', (language) => {
  expect(languageExtension(language)).toEqual([]);
});
