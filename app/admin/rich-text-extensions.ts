import { Extension, textblockTypeInputRule } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Heading from '@tiptap/extension-heading';
import Link from '@tiptap/extension-link';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle } from '@tiptap/extension-text-style';
import { HEADING_LEVELS, isSafeLink, normalizeColor, normalizeFontFamily, normalizeFontSize } from '@/lib/rich-text';

// The page title is the only level 1 heading, so "# " and pasted <h1> become level 2.
const ArticleHeading = Heading.extend({
  parseHTML() {
    return [
      { tag: 'h1', attrs: { level: 2 } },
      ...HEADING_LEVELS.map((level) => ({ tag: `h${level}`, attrs: { level } })),
      { tag: 'h5', attrs: { level: 4 } },
      { tag: 'h6', attrs: { level: 4 } },
    ];
  },
  addInputRules() {
    return [
      textblockTypeInputRule({ find: /^#{1,2}\s$/, type: this.type, getAttributes: { level: 2 } }),
      textblockTypeInputRule({ find: /^###\s$/, type: this.type, getAttributes: { level: 3 } }),
      textblockTypeInputRule({ find: /^####\s$/, type: this.type, getAttributes: { level: 4 } }),
    ];
  },
}).configure({ levels: [...HEADING_LEVELS] });

// Values are normalized while parsing, so pasted text shows only formatting that can be saved.
const styleAttribute = (
  name: string,
  property: 'fontFamily' | 'fontSize' | 'color',
  normalize: (value: unknown) => string | null,
) => ({
  default: null,
  parseHTML: (element: HTMLElement) => normalize(element.style[property]),
  renderHTML: (attributes: Record<string, unknown>) =>
    attributes[property] ? { style: `${name}: ${String(attributes[property])}` } : {},
});

const ArticleTextStyle = TextStyle.extend({
  addAttributes() {
    return {
      ...(this.parent?.() ?? {}),
      fontFamily: styleAttribute('font-family', 'fontFamily', normalizeFontFamily),
      fontSize: styleAttribute('font-size', 'fontSize', normalizeFontSize),
      color: styleAttribute('color', 'color', normalizeColor),
    };
  },
});

const FormattingShortcuts = Extension.create({
  name: 'formattingShortcuts',
  addKeyboardShortcuts() {
    const changeSize = (delta: number) => {
      const current = Number.parseInt(String(this.editor.getAttributes('textStyle').fontSize ?? '16'), 10);
      const next = Math.max(8, Math.min(96, (Number.isFinite(current) ? current : 16) + delta));
      return this.editor
        .chain()
        .focus()
        .setMark('textStyle', { fontSize: `${next}px` })
        .run();
    };
    return {
      'Mod-Shift-.': () => changeSize(2),
      'Mod-Shift-,': () => changeSize(-2),
      'Mod-Shift-l': () => this.editor.chain().focus().setTextAlign('left').run(),
      'Mod-Shift-e': () => this.editor.chain().focus().setTextAlign('center').run(),
      'Mod-Shift-r': () => this.editor.chain().focus().setTextAlign('right').run(),
      'Mod-Shift-7': () => this.editor.chain().focus().toggleOrderedList().run(),
      'Mod-Shift-8': () => this.editor.chain().focus().toggleBulletList().run(),
    };
  },
});

export const richTextExtensions = [
  StarterKit.configure({ heading: false, link: false }),
  ArticleHeading,
  Link.configure({
    openOnClick: false,
    autolink: true,
    defaultProtocol: 'https',
    isAllowedUri: (url) => isSafeLink(url),
  }),
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  ArticleTextStyle,
  FormattingShortcuts,
];
