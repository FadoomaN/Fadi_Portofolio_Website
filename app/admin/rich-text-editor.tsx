'use client';

import { EditorContent, useEditor } from '@tiptap/react';
import type { JSONContent } from '@tiptap/core';
import { useEffect, useRef } from 'react';
import type { RichTextDocument } from '@/lib/rich-text';
import { parseRichText } from '@/lib/rich-text';
import { richTextExtensions } from './rich-text-extensions';
import RichTextToolbar from './rich-text-toolbar';

const EMPTY_DOCUMENT: RichTextDocument = { type: 'doc', content: [{ type: 'paragraph' }] };

function initialContent(value: unknown, legacyText = ''): JSONContent {
  const legacy = legacyText || (typeof value === 'string' ? value : '');
  return (parseRichText(value) ??
    (legacy
      ? {
          type: 'doc',
          content: legacy
            .split(/\r?\n\s*\r?\n|\r?\n/)
            .filter(Boolean)
            .map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })),
        }
      : EMPTY_DOCUMENT)) as unknown as JSONContent;
}

const contentKey = (value: unknown, legacyText = '') =>
  value === undefined || value === null
    ? `legacy:${legacyText}`
    : typeof value === 'string'
      ? value
      : JSON.stringify(value);

/** Never place this inside a <label>: clicking the text would then press the first toolbar button, Undo. */
export default function RichTextEditor({
  value,
  legacyText,
  onChange,
  compact = false,
}: {
  value?: unknown;
  legacyText?: string;
  onChange: (value: RichTextDocument) => void;
  compact?: boolean;
}) {
  const key = contentKey(value, legacyText);
  // The content this editor already holds, either loaded from the parent or typed here.
  const heldKey = useRef(key);
  const editor = useEditor({
    extensions: richTextExtensions,
    content: initialContent(value, legacyText),
    immediatelyRender: false,
    onUpdate: ({ editor: nextEditor }) => {
      const document = nextEditor.getJSON() as RichTextDocument;
      heldKey.current = contentKey(document);
      onChange(document);
    },
  });

  useEffect(() => {
    // Replacing the document moves the cursor, so do it only for content from outside, such as another record.
    if (!editor || key === heldKey.current) return;
    heldKey.current = key;
    // Keep the replacement out of undo history, so undo cannot bring back another record's text.
    editor
      .chain()
      .setMeta('addToHistory', false)
      .setContent(initialContent(value, legacyText), { emitUpdate: false })
      .run();
  }, [editor, key, value, legacyText]);

  if (!editor) return null;
  return (
    <div className={`rich-text-editor${compact ? ' is-compact' : ''}`}>
      <RichTextToolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
