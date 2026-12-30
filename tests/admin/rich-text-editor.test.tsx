// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Editor } from '@tiptap/core';
import { useState } from 'react';
import { afterEach, expect, test } from 'vitest';
import RichTextEditor from '@/app/admin/rich-text-editor';
import { serializeRichText } from '@/lib/rich-text';

afterEach(cleanup);

const paragraph = (text: string) =>
  JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });

/** Stores the text the way News, About and Journey do: as a JSON string. */
function Form({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <button type="button" onClick={() => setValue(paragraph('Second'))}>
        Open second record
      </button>
      <RichTextEditor value={value} onChange={(document) => setValue(serializeRichText(document))} />
    </>
  );
}

function open(text: string) {
  const { container } = render(<Form initial={paragraph(text)} />);
  return (container.querySelector('.tiptap') as unknown as { editor: Editor }).editor;
}

const type = (editor: Editor, text: string) => {
  for (const letter of text)
    act(() => {
      editor.view.dispatch(editor.state.tr.insertText(letter));
    });
};

test('typing in the middle of a sentence stays in the middle', () => {
  const editor = open('Hello world');
  act(() => {
    editor.commands.setTextSelection(7);
  });
  type(editor, 'brave new ');
  expect(editor.getText()).toBe('Hello brave new world');
});

test('opening another record replaces the text, and undo does not bring the old text back', () => {
  const editor = open('First');
  type(editor, 'My ');
  fireEvent.click(screen.getByText('Open second record'));
  expect(editor.getText()).toBe('Second');
  act(() => {
    editor.commands.undo();
  });
  expect(editor.getText()).not.toContain('First');
});
