'use client';

import { EditorContent, useEditor } from '@tiptap/react';
import type { JSONContent } from '@tiptap/core';
import { useEffect, useRef, useState } from 'react';
import type { RichTextDocument } from '@/lib/rich-text';
import { isSafeLink, parseRichText } from '@/lib/rich-text';
import { richTextExtensions } from './rich-text-extensions';

const FONT_FAMILIES = ['Arial', 'Helvetica', 'Inter', 'Roboto', 'Open Sans', 'Source Sans 3', 'Georgia', 'Times New Roman', 'Merriweather', 'IBM Plex Sans', 'IBM Plex Mono', 'JetBrains Mono', 'Courier New'];
const FONT_SIZES = [12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64];
const EMPTY_DOCUMENT: RichTextDocument = { type: 'doc', content: [{ type: 'paragraph' }] };

function initialContent(value: unknown, legacyText = ''): JSONContent {
  const legacy = legacyText || (typeof value === 'string' ? value : '');
  return (parseRichText(value) ?? (legacy ? { type: 'doc', content: legacy.split(/\r?\n\s*\r?\n|\r?\n/).filter(Boolean).map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) } : EMPTY_DOCUMENT)) as unknown as JSONContent;
}

const contentKey = (value: unknown, legacyText = '') => value === undefined || value === null
  ? `legacy:${legacyText}`
  : typeof value === 'string' ? value : JSON.stringify(value);

function stopSelectionLoss(event: React.MouseEvent) { event.preventDefault(); }

/** Never place this inside a <label>: clicking the text would then press the first toolbar button, Undo. */
export default function RichTextEditor({ value, legacyText, onChange, compact = false }: { value?: unknown; legacyText?: string; onChange: (value: RichTextDocument) => void; compact?: boolean }) {
  const [openMenu, setOpenMenu] = useState<'font' | 'size' | 'align' | 'list' | null>(null);
  const sizeInput = useRef<HTMLInputElement>(null);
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
    editor.chain().setMeta('addToHistory', false).setContent(initialContent(value, legacyText), { emitUpdate: false }).run();
  }, [editor, key, value, legacyText]);

  if (!editor) return null;
  const action = (label: string, active: boolean, onClick: () => void, title: string) => <button type="button" className={active ? 'is-active' : ''} aria-pressed={active} title={title} onMouseDown={stopSelectionLoss} onClick={onClick}>{label}</button>;
  const setLink = () => { const href = window.prompt('Link address', editor.getAttributes('link').href ?? 'https://'); if (href === null) return; if (!href.trim()) editor.chain().focus().extendMarkRange('link').unsetLink().run(); else if (isSafeLink(href.trim())) editor.chain().focus().extendMarkRange('link').setLink({ href: href.trim() }).run(); };
  const setSize = (valueToSet: string) => { const size = Math.max(8, Math.min(96, Number.parseInt(valueToSet, 10))); if (Number.isFinite(size)) editor.chain().focus().setMark('textStyle', { fontSize: `${size}px` }).run(); setOpenMenu(null); };
  const currentSize = String(editor.getAttributes('textStyle').fontSize ?? '16px').replace('px', '');
  return <div className={`rich-text-editor${compact ? ' is-compact' : ''}`}>
    <div className="rich-text-toolbar" aria-label="Text formatting">
      {action('↶', false, () => editor.chain().focus().undo().run(), 'Undo (Ctrl+Z)')}
      {action('↷', false, () => editor.chain().focus().redo().run(), 'Redo (Ctrl+Y)')}
      <div className="rich-text-popover"><button type="button" className="rich-text-menu-button" aria-expanded={openMenu === 'font'} onMouseDown={stopSelectionLoss} onClick={() => setOpenMenu(openMenu === 'font' ? null : 'font')}>Font ▾</button>{openMenu === 'font' && <div className="rich-text-menu">{FONT_FAMILIES.map((font) => <button type="button" key={font} style={{ fontFamily: font }} onMouseDown={stopSelectionLoss} onClick={() => { editor.chain().focus().setMark('textStyle', { fontFamily: font }).run(); setOpenMenu(null); }}>{font}</button>)}</div>}</div>
      <div className="rich-text-popover"><button type="button" className="rich-text-menu-button" aria-expanded={openMenu === 'size'} onMouseDown={stopSelectionLoss} onClick={() => setOpenMenu(openMenu === 'size' ? null : 'size')}>{currentSize}px ▾</button>{openMenu === 'size' && <div className="rich-text-menu rich-text-size-menu"><div><input ref={sizeInput} type="number" min="8" max="96" defaultValue={currentSize} aria-label="Custom font size" onKeyDown={(event) => { if (event.key === 'Enter') setSize(event.currentTarget.value); }} /><button type="button" onMouseDown={stopSelectionLoss} onClick={() => setSize(sizeInput.current?.value ?? currentSize)}>Apply</button></div>{FONT_SIZES.map((size) => <button type="button" key={size} onMouseDown={stopSelectionLoss} onClick={() => setSize(String(size))}>{size}px</button>)}</div>}</div>
      {action('B', editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), 'Bold (Ctrl+B)')}
      {action('I', editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), 'Italic (Ctrl+I)')}
      {action('U', editor.isActive('underline'), () => editor.chain().focus().toggleUnderline().run(), 'Underline (Ctrl+U)')}
      {action('S', editor.isActive('strike'), () => editor.chain().focus().toggleStrike().run(), 'Strikethrough (Ctrl+Shift+X)')}
      <label className="rich-text-color" title="Text color"><span>A</span><input type="color" defaultValue="#111820" aria-label="Text color" onChange={(event) => editor.chain().focus().setMark('textStyle', { color: event.target.value }).run()} /></label>
      <div className="rich-text-popover"><button type="button" className="rich-text-menu-button" aria-expanded={openMenu === 'align'} onMouseDown={stopSelectionLoss} onClick={() => setOpenMenu(openMenu === 'align' ? null : 'align')}>Align ▾</button>{openMenu === 'align' && <div className="rich-text-menu">{[['left', 'Left'], ['center', 'Center'], ['right', 'Right'], ['justify', 'Justify']].map(([valueToSet, label]) => <button type="button" key={valueToSet} onMouseDown={stopSelectionLoss} onClick={() => { editor.chain().focus().setTextAlign(valueToSet).run(); setOpenMenu(null); }}>{label}</button>)}</div>}</div>
      <div className="rich-text-popover"><button type="button" className="rich-text-menu-button" aria-expanded={openMenu === 'list'} onMouseDown={stopSelectionLoss} onClick={() => setOpenMenu(openMenu === 'list' ? null : 'list')}>List ▾</button>{openMenu === 'list' && <div className="rich-text-menu"><button type="button" onMouseDown={stopSelectionLoss} onClick={() => { editor.chain().focus().toggleBulletList().run(); setOpenMenu(null); }}>Bulleted</button><button type="button" onMouseDown={stopSelectionLoss} onClick={() => { editor.chain().focus().toggleOrderedList().run(); setOpenMenu(null); }}>Numbered</button></div>}</div>
      {action('Link', editor.isActive('link'), setLink, 'Add link')}
      {action('Clear', false, () => editor.chain().focus().clearNodes().unsetAllMarks().run(), 'Clear formatting')}
    </div>
    <EditorContent editor={editor} />
  </div>;
}
