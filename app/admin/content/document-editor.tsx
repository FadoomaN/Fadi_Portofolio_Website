'use client';

import { TextSelection } from '@tiptap/pm/state';
import type { Editor, JSONContent } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';
import { useRef, useState, type ReactNode } from 'react';
import type { RichTextDocument, RichTextNode } from '@/lib/rich-text';
import { errorMessage, uploadMedia } from '../admin-request';
import BlockDialog from '../blocks/block-dialog';
import { LibraryDialog } from '../media/library-button';
import { MenuItem, ToolbarMenu } from '../components/menu';
import RichTextToolbar from '../rich-text-toolbar';
import { blockExtensions, documentExtensions } from './document-nodes';

/** Adds a part after the paragraph, list or quote with the cursor. An empty paragraph is replaced. */
export function insertSection(editor: Editor, content: JSONContent) {
  const { $from } = editor.state.selection;
  const top = $from.depth ? $from.node(1) : null;
  const isEmpty = top?.type.name === 'paragraph' && !top.content.size;
  const end = $from.depth ? $from.after(1) : editor.state.selection.to;
  const from = isEmpty ? $from.before(1) : end;
  return editor
    .chain()
    .insertContentAt({ from, to: end }, [content, { type: 'paragraph' }], { updateSelection: false })
    .command(({ tr }) => {
      const next = from + (tr.doc.nodeAt(from)?.nodeSize ?? 0) + 1;
      tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(next, tr.doc.content.size))));
      return true;
    })
    .scrollIntoView()
    .focus()
    .run();
}

/** Leaves out settings that code and dividers only have at the top level, such as a file name. */
function withoutNestedSettings(node: RichTextNode): RichTextNode {
  const content = node.content?.map(withoutNestedSettings);
  if (node.type === 'codeBlock') return { ...node, attrs: { language: node.attrs?.language } };
  if (node.type === 'horizontalRule') return { type: node.type };
  return content ? { ...node, content } : node;
}

/** Without the empty paragraph that the editor keeps at the end to click into. */
function readContent(doc: Editor['state']['doc']) {
  const { content = [] } = doc.toJSON() as RichTextDocument;
  const last = content.at(-1);
  const isEmptyEnd = content.length > 1 && last?.type === 'paragraph' && !last.content?.length;
  return {
    type: 'doc',
    content: (isEmptyEnd ? content.slice(0, -1) : content).map((node) =>
      ['bulletList', 'orderedList', 'blockquote'].includes(node.type ?? '') ? withoutNestedSettings(node) : node,
    ),
  } satisfies RichTextDocument;
}

const imagesIn = (data: DataTransfer | null) =>
  Array.from(data?.files ?? []).filter((file) => file.type.startsWith('image/'));

type Props = {
  /** Only read when the editor opens. Give the component a new key to show another document. */
  initial: RichTextDocument;
  onChange: (document: RichTextDocument) => void;
  /** The text is a reusable block, which can't hold another one. */
  isBlock?: boolean;
  /** Shown between the toolbar and the text. */
  children?: ReactNode;
};

export default function DocumentEditor({ initial, onChange, isBlock, children }: Props) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [choosing, setChoosing] = useState<'image' | 'block' | null>(null);
  const [unreadable, setUnreadable] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  const addImages = async (target: Editor, files: File[]) => {
    setUploading(true);
    setError('');
    try {
      for (const file of files) insertSection(target, { type: 'image', attrs: { src: await uploadMedia(file) } });
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setUploading(false);
    }
  };

  const editor = useEditor({
    extensions: isBlock ? blockExtensions : documentExtensions,
    content: (initial.content.length ? initial : { type: 'doc', content: [{ type: 'paragraph' }] }) as JSONContent,
    immediatelyRender: false,
    enableContentCheck: true,
    onContentError: ({ error: reason, disableCollaboration }) => {
      disableCollaboration();
      setUnreadable(reason.message);
    },
    editorProps: {
      attributes: { 'aria-label': 'Article text', role: 'textbox', 'aria-multiline': 'true' },
      handlePaste: (_, event) => {
        const files = imagesIn(event.clipboardData);
        // A copied table or text can carry a picture of itself. The text is what was meant.
        if (!files.length || event.clipboardData?.getData('text/plain') || !editor) return false;
        void addImages(editor, files);
        return true;
      },
      handleDrop: (_, event) => {
        const files = imagesIn(event.dataTransfer);
        if (!files.length || !editor) return false;
        event.preventDefault();
        void addImages(editor, files);
        return true;
      },
    },
    onUpdate: ({ editor: source, transaction }) => {
      const content = readContent(source.state.doc);
      if (JSON.stringify(content) !== JSON.stringify(readContent(transaction.before))) onChange(content);
    },
  });
  if (!editor) return null;

  const insert = (type: string, close: () => void) => {
    insertSection(editor, { type });
    close();
  };

  // Tiptap leaves out what it can't read. Editing the rest would save the text without it.
  if (unreadable) {
    return (
      <div className="document-page">
        {children}
        <p className="admin-save-error" role="alert">
          Part of this text can’t be shown here, so the text stays closed. It is stored unchanged. ({unreadable})
        </p>
      </div>
    );
  }

  return (
    <>
      <RichTextToolbar editor={editor}>
        <ToolbarMenu label={uploading ? 'Uploading…' : 'Insert'} title="Insert">
          {(close) => (
            <>
              <MenuItem
                onSelect={() => {
                  picker.current?.click();
                  close();
                }}
              >
                Image
              </MenuItem>
              <MenuItem
                onSelect={() => {
                  setChoosing('image');
                  close();
                }}
              >
                Image from the library
              </MenuItem>
              <MenuItem onSelect={() => insert('gallery', close)}>Gallery</MenuItem>
              <MenuItem onSelect={() => insert('codeBlock', close)}>Code</MenuItem>
              <MenuItem onSelect={() => insert('githubCode', close)}>Code from GitHub</MenuItem>
              <MenuItem onSelect={() => insert('githubActivity', close)}>Latest GitHub commits</MenuItem>
              <MenuItem onSelect={() => insert('milestone', close)}>Milestone</MenuItem>
              <MenuItem onSelect={() => insert('horizontalRule', close)}>Divider</MenuItem>
              {!isBlock && (
                <MenuItem
                  onSelect={() => {
                    setChoosing('block');
                    close();
                  }}
                >
                  Reusable block
                </MenuItem>
              )}
            </>
          )}
        </ToolbarMenu>
        <input
          ref={picker}
          type="file"
          hidden
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif"
          aria-label="Image to insert"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            if (files.length) void addImages(editor, files);
          }}
        />
      </RichTextToolbar>
      {choosing === 'image' && (
        <LibraryDialog
          onClose={() => setChoosing(null)}
          onChoose={({ src, alt }) => insertSection(editor, { type: 'image', attrs: { src, alt } })}
        />
      )}
      {choosing === 'block' && (
        <BlockDialog
          onClose={() => setChoosing(null)}
          onChoose={(id) => insertSection(editor, { type: 'sharedBlock', attrs: { id } })}
        />
      )}
      <div className="document-page">
        {children}
        {error && (
          <p className="admin-save-error" role="alert">
            {error}
          </p>
        )}
        <EditorContent editor={editor} className="document-text" />
      </div>
    </>
  );
}
