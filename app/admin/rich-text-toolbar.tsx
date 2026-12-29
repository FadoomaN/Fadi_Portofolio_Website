'use client';

import { useEditorState, type Editor } from '@tiptap/react';
import { useEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react';
import { isSafeLink } from '@/lib/rich-text';

const FONT_FAMILIES = [
  'Arial',
  'Helvetica',
  'Inter',
  'Roboto',
  'Open Sans',
  'Source Sans 3',
  'Georgia',
  'Times New Roman',
  'Merriweather',
  'IBM Plex Sans',
  'IBM Plex Mono',
  'JetBrains Mono',
  'Courier New',
];
const FONT_SIZES = [12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64];
const ALIGNMENTS = [
  ['left', 'Left'],
  ['center', 'Center'],
  ['right', 'Right'],
  ['justify', 'Justify'],
] as const;
const HEADINGS = [
  [2, 'Heading'],
  [3, 'Subheading'],
  [4, 'Small heading'],
] as const;

// A mouse press would otherwise move the focus, and the selection with it, out of the text.
const keepSelection = (event: MouseEvent) => event.preventDefault();

type MenuProps = {
  label: string;
  title: string;
  active?: boolean;
  className?: string;
  children: (close: () => void) => ReactNode;
};

/** A button that opens a small panel. Escape, a press outside, or moving on closes it. */
export function ToolbarMenu({ label, title, active = false, className = '', children }: MenuProps) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  };
  // The focus can stay in the text while the panel is open, so the whole page is watched.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      if (box.current?.contains(document.activeElement)) button.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);
  return (
    <div ref={box} className={`rich-text-popover${className === 'is-right' ? ' is-right' : ''}`} onBlur={onBlur}>
      <button
        ref={button}
        type="button"
        className={`rich-text-menu-button${active ? ' is-active' : ''}`}
        title={title}
        aria-expanded={open}
        onMouseDown={keepSelection}
        onClick={() => setOpen(!open)}
      >
        {label} ▾
      </button>
      {open && <div className={`rich-text-menu ${className}`}>{children(() => setOpen(false))}</div>}
    </div>
  );
}

export function MenuItem({
  children,
  onSelect,
  style,
  disabled,
}: {
  children: ReactNode;
  onSelect: () => void;
  style?: { fontFamily: string };
  disabled?: boolean;
}) {
  return (
    <button type="button" style={style} disabled={disabled} onMouseDown={keepSelection} onClick={onSelect}>
      {children}
    </button>
  );
}

function styleName(editor: Editor) {
  if (editor.isActive('blockquote')) return 'Quote';
  return HEADINGS.find(([level]) => editor.isActive('heading', { level }))?.[1] ?? 'Text';
}

/** `children` are added at the end, for what one editor has and others do not. */
export default function RichTextToolbar({ editor, children }: { editor: Editor; children?: ReactNode }) {
  const current = useEditorState({
    editor,
    selector: ({ editor: source }) => ({
      style: styleName(source),
      size: String(source.getAttributes('textStyle').fontSize ?? '16px').replace('px', ''),
      bold: source.isActive('bold'),
      italic: source.isActive('italic'),
      underline: source.isActive('underline'),
      strike: source.isActive('strike'),
      code: source.isActive('code'),
      href: source.getAttributes('link').href as string | undefined,
      isList: source.isActive('bulletList') || source.isActive('orderedList'),
      canUndo: source.can().undo(),
      canRedo: source.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();
  const button = (label: string, title: string, active: boolean, onClick: () => void, disabled = false) => (
    <button
      type="button"
      className={active ? 'is-active' : ''}
      aria-pressed={active}
      aria-label={title}
      title={title}
      disabled={disabled}
      onMouseDown={keepSelection}
      onClick={onClick}
    >
      {label}
    </button>
  );
  const setSize = (value: string, close: () => void) => {
    const size = Math.max(8, Math.min(96, Number.parseInt(value, 10)));
    if (Number.isFinite(size))
      run()
        .setMark('textStyle', { fontSize: `${size}px` })
        .run();
    close();
  };

  return (
    <div className="rich-text-toolbar" role="group" aria-label="Text formatting">
      {button('↶', 'Undo (Ctrl+Z)', false, () => run().undo().run(), !current.canUndo)}
      {button('↷', 'Redo (Ctrl+Y)', false, () => run().redo().run(), !current.canRedo)}
      <ToolbarMenu label={current.style} title="Paragraph style" active={current.style !== 'Text'}>
        {(close) => (
          <>
            <MenuItem
              onSelect={() => {
                run().clearNodes().run();
                close();
              }}
            >
              Text
            </MenuItem>
            {HEADINGS.map(([level, name]) => (
              <MenuItem
                key={level}
                onSelect={() => {
                  run().clearNodes().setHeading({ level }).run();
                  close();
                }}
              >
                {name}
              </MenuItem>
            ))}
            <MenuItem
              onSelect={() => {
                run().clearNodes().setBlockquote().run();
                close();
              }}
            >
              Quote
            </MenuItem>
          </>
        )}
      </ToolbarMenu>
      <ToolbarMenu label="Font" title="Font family">
        {(close) =>
          FONT_FAMILIES.map((font) => (
            <MenuItem
              key={font}
              style={{ fontFamily: font }}
              onSelect={() => {
                run().setMark('textStyle', { fontFamily: font }).run();
                close();
              }}
            >
              {font}
            </MenuItem>
          ))
        }
      </ToolbarMenu>
      <ToolbarMenu label={`${current.size}px`} title="Font size" className="rich-text-size-menu">
        {(close) => <SizeMenu size={current.size} onSelect={(size) => setSize(size, close)} />}
      </ToolbarMenu>
      {button('B', 'Bold (Ctrl+B)', current.bold, () => run().toggleBold().run())}
      {button('I', 'Italic (Ctrl+I)', current.italic, () => run().toggleItalic().run())}
      {button('U', 'Underline (Ctrl+U)', current.underline, () => run().toggleUnderline().run())}
      {button('S', 'Strikethrough (Ctrl+Shift+S)', current.strike, () => run().toggleStrike().run())}
      {button('</>', 'Code in the text (Ctrl+E)', current.code, () => run().toggleCode().run())}
      <label className="rich-text-color" title="Text color">
        <span aria-hidden="true">A</span>
        <input
          type="color"
          defaultValue="#111820"
          aria-label="Text color"
          onChange={(event) => run().setMark('textStyle', { color: event.target.value }).run()}
        />
      </label>
      <ToolbarMenu label="Align" title="Text alignment">
        {(close) =>
          ALIGNMENTS.map(([value, name]) => (
            <MenuItem
              key={value}
              onSelect={() => {
                run().setTextAlign(value).run();
                close();
              }}
            >
              {name}
            </MenuItem>
          ))
        }
      </ToolbarMenu>
      <ToolbarMenu label="List" title="List" active={current.isList}>
        {(close) => (
          <>
            <MenuItem
              onSelect={() => {
                run().toggleBulletList().run();
                close();
              }}
            >
              Bulleted
            </MenuItem>
            <MenuItem
              onSelect={() => {
                run().toggleOrderedList().run();
                close();
              }}
            >
              Numbered
            </MenuItem>
          </>
        )}
      </ToolbarMenu>
      <ToolbarMenu label="Link" title="Link" active={Boolean(current.href)} className="rich-text-link-menu">
        {(close) => <LinkMenu editor={editor} href={current.href ?? ''} close={close} />}
      </ToolbarMenu>
      {button('Clear', 'Clear formatting', false, () => run().clearNodes().unsetAllMarks().run())}
      {children}
    </div>
  );
}

function SizeMenu({ size, onSelect }: { size: string; onSelect: (size: string) => void }) {
  const [value, setValue] = useState(size);
  return (
    <>
      <div>
        <input
          type="number"
          min="8"
          max="96"
          value={value}
          aria-label="Custom font size"
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              onSelect(value);
            }
          }}
        />
        <MenuItem onSelect={() => onSelect(value)}>Apply</MenuItem>
      </div>
      {FONT_SIZES.map((option) => (
        <MenuItem key={option} onSelect={() => onSelect(String(option))}>
          {option}px
        </MenuItem>
      ))}
    </>
  );
}

function LinkMenu({ editor, href, close }: { editor: Editor; href: string; close: () => void }) {
  const [value, setValue] = useState(href);
  const [error, setError] = useState('');
  const link = () => editor.chain().focus().extendMarkRange('link');
  const apply = () => {
    const typed = value.trim();
    const address = typed && !/^[a-z]+:/i.test(typed) ? `https://${typed}` : typed;
    if (!isSafeLink(address)) {
      setError('Use a web address or mailto:');
      return;
    }
    // Without selected text there is nothing to link, so the address itself is added.
    if (editor.state.selection.empty && !href)
      editor
        .chain()
        .focus()
        .insertContent({ type: 'text', text: address, marks: [{ type: 'link', attrs: { href: address } }] })
        .run();
    else link().setLink({ href: address }).run();
    close();
  };
  return (
    <>
      <input
        autoFocus
        type="url"
        value={value}
        placeholder="https://"
        aria-label="Link address"
        onChange={(event) => {
          setValue(event.target.value);
          setError('');
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            apply();
          }
        }}
      />
      {error && <p role="alert">{error}</p>}
      <div>
        <MenuItem onSelect={apply}>Apply</MenuItem>
        {href && (
          <MenuItem
            onSelect={() => {
              link().unsetLink().run();
              close();
            }}
          >
            Remove link
          </MenuItem>
        )}
      </div>
    </>
  );
}
