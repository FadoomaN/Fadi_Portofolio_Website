// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Editor } from '@tiptap/core';
import { afterEach, expect, test, vi } from 'vitest';
import DocumentEditor, { insertSection } from '@/app/admin/content/document-editor';
import { moveSection } from '@/app/admin/content/section-parts';
import { readDocument } from '@/lib/content-document';
import type { RichTextDocument } from '@/lib/rich-text';

vi.mock('@/app/admin/project-code-editor', () => ({
  default: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <textarea aria-label="Code" value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}));
afterEach(cleanup);

const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const everything: RichTextDocument = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Start' }] },
    paragraph('Text'),
    {
      type: 'codeBlock',
      attrs: { language: 'c', filename: 'main.c', caption: 'Entry', lineNumbers: true },
      content: [{ type: 'text', text: 'int main(void) {\n  return 0;\n}' }],
    },
    {
      type: 'image',
      attrs: { src: '/images/a.png', alt: 'Board', caption: 'The board', fit: 'cover', focalX: 20, focalY: 80 },
    },
    {
      type: 'milestone',
      attrs: { title: 'First run', description: 'It blinks', status: 'DONE', targetDate: '2026-12-01' },
    },
    {
      type: 'githubCode',
      attrs: {
        repo: 'owner/repo',
        path: 'src/a.c',
        ref: 'main',
        startLine: 3,
        endLine: 9,
        language: 'c',
        lineNumbers: true,
      },
    },
    {
      type: 'gallery',
      attrs: { images: [{ src: '/images/b.png', alt: 'Case', caption: 'The case' }], caption: 'The build' },
    },
    { type: 'githubActivity', attrs: { repo: '' } },
    { type: 'horizontalRule', attrs: { label: 'Next' } },
    paragraph('End'),
  ],
};

function open(initial: RichTextDocument) {
  const onChange = vi.fn<(document: RichTextDocument) => void>();
  const { container } = render(<DocumentEditor initial={initial} onChange={onChange} />);
  const { editor } = container.querySelector('.tiptap') as unknown as { editor: Editor };
  const types = () => editor.getJSON().content?.map(({ type }) => type);
  return { editor, onChange, types, stored: () => readDocument(editor.getJSON()) };
}

test('every kind of content survives opening and saving', () => {
  const { stored, onChange } = open(everything);
  expect(stored()).toEqual(readDocument(everything));
  expect(onChange).not.toHaveBeenCalled();
});

test('content survives being copied and pasted', () => {
  const { editor, stored } = open(everything);
  const html = editor.getHTML();
  act(() => {
    editor.commands.setContent(html);
  });
  expect(stored()).toEqual(readDocument(everything));
});

test('code is edited in its own editor', async () => {
  const { stored } = open(everything);
  fireEvent.change(await screen.findByLabelText('Code'), { target: { value: 'int x;' } });
  expect(stored().content[2].content).toEqual([{ type: 'text', text: 'int x;' }]);
  fireEvent.change(screen.getByLabelText('Code'), { target: { value: '' } });
  expect(stored().content[2].content).toEqual([]);
});

test('a part is added after the text with the cursor, and an empty paragraph is replaced', () => {
  const { editor, types } = open({ type: 'doc', content: [paragraph('One'), paragraph('Two')] });
  act(() => {
    editor.commands.setTextSelection(2);
    insertSection(editor, { type: 'milestone' });
  });
  expect(types()).toEqual(['paragraph', 'milestone', 'paragraph', 'paragraph']);
  act(() => {
    insertSection(editor, { type: 'horizontalRule' });
  });
  expect(types()).toEqual(['paragraph', 'milestone', 'horizontalRule', 'paragraph', 'paragraph']);
});

test('a part moves past its neighbours and stops at the ends', () => {
  const { editor, types } = open({
    type: 'doc',
    content: [paragraph('One'), { type: 'horizontalRule' }, paragraph('Two')],
  });
  act(() => {
    moveSection(editor, 5, 1);
  });
  // The editor adds an empty paragraph after a part at the end.
  expect(types()).toEqual(['paragraph', 'paragraph', 'horizontalRule', 'paragraph']);
  act(() => {
    expect(moveSection(editor, 0, -1)).toBe(false);
  });
  act(() => {
    moveSection(editor, 10, -1);
  });
  expect(types()).toEqual(['paragraph', 'horizontalRule', 'paragraph', 'paragraph']);
});

test('clicking into an article that ends with an image does not count as a change', () => {
  const { editor, types, onChange } = open({
    type: 'doc',
    content: [paragraph('One'), { type: 'image', attrs: { src: '/images/a.png' } }],
  });
  act(() => {
    editor.commands.setTextSelection(2);
  });
  expect(types()).toEqual(['paragraph', 'image', 'paragraph']);
  expect(onChange).not.toHaveBeenCalled();
  act(() => {
    editor.commands.insertContent('!');
  });
  expect(onChange.mock.lastCall?.[0].content.map(({ type }) => type)).toEqual(['paragraph', 'image']);
});

test('a list item can start with a heading or a quote', () => {
  const item = (node: object) => ({ type: 'listItem', content: [node] });
  const document = {
    type: 'doc',
    content: [
      {
        type: 'bulletList',
        content: [
          item({ type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Part' }] }),
          item({ type: 'blockquote', content: [paragraph('Said')] }),
        ],
      },
      paragraph('End'),
    ],
  } as RichTextDocument;
  const { stored } = open(document);
  expect(stored()).toEqual(readDocument(document));
  expect(screen.queryByRole('alert')).toBeNull();
});

test('text that the editor cannot show stays as it is and cannot be edited', async () => {
  const onChange = vi.fn();
  render(
    <DocumentEditor initial={{ type: 'doc', content: [paragraph('One'), { type: 'unknown' }] }} onChange={onChange} />,
  );
  expect((await screen.findByRole('alert')).textContent).toContain('It is stored unchanged.');
  expect(screen.queryByRole('group', { name: 'Text formatting' })).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
});

test('pasted lists and quoted code only keep what the page can show', () => {
  const { editor, onChange } = open({ type: 'doc', content: [paragraph('One')] });
  act(() => {
    editor.commands.setContent(
      '<ol type="a"><li><p>First</p></li></ol><blockquote><pre data-filename="&quot;a.c&quot;"><code class="language-c">int x;</code></pre></blockquote><p>End</p>',
      { emitUpdate: true },
    );
  });
  expect(readDocument(onChange.mock.lastCall?.[0]).content).toMatchObject([
    { type: 'orderedList' },
    { type: 'blockquote', content: [{ type: 'codeBlock', attrs: { language: 'c' } }] },
    { type: 'paragraph' },
  ]);
});

test('a half-typed repository is not stored, because the server would refuse the whole draft', async () => {
  const { stored } = open({ type: 'doc', content: [{ type: 'githubActivity', attrs: { repo: 'owner/repo' } }] });
  const field = await screen.findByLabelText(/Repository/);
  fireEvent.change(field, { target: { value: 'other' } });
  expect(stored().content[0].attrs).toEqual({ repo: 'owner/repo' });
  expect(screen.getByText(/Not saved yet/)).toBeTruthy();
  fireEvent.change(field, { target: { value: 'https://github.com/other/project' } });
  expect(stored().content[0].attrs).toEqual({ repo: 'other/project' });
});
