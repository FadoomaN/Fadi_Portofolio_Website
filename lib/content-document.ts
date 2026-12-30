import { safeReference } from './content';
import { InputError } from './input-error';
import { isUuid } from './uuid';
import {
  isSafeAlignment,
  isSafeCodeLanguage,
  isSafeLink,
  legacyParagraphs,
  normalizeColor,
  normalizeFontFamily,
  normalizeFontSize,
  parseRichText,
  type RichTextDocument,
  type RichTextMark,
  type RichTextNode,
} from './rich-text';
import { REPOSITORY, type ProjectBlock } from './projects';

/**
 * One document per article: ordinary rich text, plus these nodes at the top level.
 * The public page draws them with the same components as the earlier project blocks.
 */
type Block = Pick<ProjectBlock, 'type' | 'data'>;
/** What the public page draws. The earlier editors had no galleries. */
export type ArticleBlock = { type: ProjectBlock['type'] | 'gallery' | 'poll'; data: Attributes };
export type GalleryImage = { src: string; alt: string; caption: string };
export const MAX_GALLERY_IMAGES = 30;
type Attributes = Record<string, unknown>;

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const plainNode = (value: string): RichTextNode[] => (value ? [{ type: 'text', text: value }] : []);
const paragraph = (value: string): RichTextNode => ({ type: 'paragraph', content: plainNode(value) });

const HEADING_SIZES = { large: 2, medium: 3, small: 4 } as const;
const sizeOfLevel = (level: unknown) => (level === 3 ? 'medium' : level === 4 ? 'small' : 'large');

export function plainText(node: RichTextNode): string {
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return ' ';
  const separator = node.type === 'paragraph' || node.type === 'heading' || node.type === 'codeBlock' ? '' : ' ';
  return (node.content ?? []).map(plainText).join(separator);
}

/** The text of an article without formatting, one paragraph for each part. */
export const paragraphs = (document: RichTextDocument) => document.content.map(plainText).filter(Boolean).join('\n\n');

/** Converts the blocks of the earlier editors to one document. */
export function blocksToDocument(blocks: Block[]): RichTextDocument {
  return { type: 'doc', content: blocks.flatMap(blockToNodes) };
}

function blockToNodes({ type, data }: Block): RichTextNode[] {
  switch (type) {
    case 'title': {
      const level = HEADING_SIZES[data.size as keyof typeof HEADING_SIZES] ?? 2;
      const heading = { type: 'heading', attrs: { level }, content: plainNode(text(data.title)) };
      return data.subtitle ? [heading, paragraph(text(data.subtitle))] : [heading];
    }
    case 'text':
      return parseRichText(data.richText)?.content ?? legacyParagraphs(text(data.text)).map(paragraph);
    case 'code':
      return [
        {
          type: 'codeBlock',
          attrs: {
            language: text(data.language),
            filename: text(data.filename),
            caption: text(data.caption),
            lineNumbers: data.lineNumbers === true,
          },
          content: plainNode(text(data.code)),
        },
      ];
    case 'image':
      return [
        {
          type: 'image',
          attrs: {
            src: text(data.mediaReference),
            alt: text(data.alt),
            caption: text(data.caption),
            fit: data.fit === 'cover' ? 'cover' : 'contain',
            focalX: percentage(data.positionX),
            focalY: percentage(data.positionY),
          },
        },
      ];
    case 'milestone':
      return [{ type: 'milestone', attrs: known('milestone', data) }];
    case 'divider':
      return [{ type: 'horizontalRule', attrs: { label: text(data.label) } }];
    case 'github_code':
      return [
        {
          type: 'githubCode',
          attrs: {
            ...known('githubCode', data),
            startLine: Number(data.startLine) || undefined,
            endLine: Number(data.endLine) || undefined,
          },
        },
      ];
    case 'github_activity':
      return [{ type: 'githubActivity', attrs: known('githubActivity', data) }];
  }
}

/** Leaves out settings that no page has ever shown. */
function known(type: string, data: Attributes) {
  return Object.fromEntries(Object.keys(BLOCK_NODES[type]).map((name) => [name, data[name]]));
}

function percentage(value: unknown) {
  const number = Number(value ?? 50);
  return Number.isFinite(number) ? Math.max(0, Math.min(100, number)) : 50;
}

/**
 * Splits a document into the blocks that the public page draws. Projects draw
 * headings and dividers as blocks of their own; News keeps them in the text.
 */
export function documentToBlocks(document: RichTextDocument, { headingBlocks = true } = {}): ArticleBlock[] {
  const blocks: ArticleBlock[] = [];
  let run: RichTextNode[] = [];
  const endRun = () => {
    if (run.length) blocks.push({ type: 'text', data: { richText: { type: 'doc', content: run } } });
    run = [];
  };
  for (const node of document.content) {
    const staysInText = !headingBlocks && (node.type === 'heading' || node.type === 'horizontalRule');
    const block = staysInText ? null : nodeToBlock(node);
    if (!block) run.push(node);
    else {
      endRun();
      blocks.push(block);
    }
  }
  endRun();
  return blocks;
}

function nodeToBlock(node: RichTextNode): ArticleBlock | null {
  const attrs: Attributes = node.attrs ?? {};
  switch (node.type) {
    case 'heading': {
      // A heading with its own formatting stays rich text, so that the formatting shows.
      const isPlain =
        !attrs.textAlign && (node.content ?? []).every((child) => child.type === 'text' && !child.marks?.length);
      return isPlain ? { type: 'title', data: { title: plainText(node), size: sizeOfLevel(attrs.level) } } : null;
    }
    case 'codeBlock':
      return { type: 'code', data: { ...attrs, language: attrs.language || 'other', code: plainText(node) } };
    case 'image':
      return {
        type: 'image',
        data: {
          mediaReference: attrs.src,
          alt: attrs.alt,
          caption: attrs.caption,
          fit: attrs.fit,
          positionX: attrs.focalX,
          positionY: attrs.focalY,
        },
      };
    case 'gallery':
      return { type: 'gallery', data: attrs };
    case 'horizontalRule':
      return { type: 'divider', data: { label: attrs.label } };
    case 'milestone':
      return { type: 'milestone', data: attrs };
    case 'githubCode':
      return { type: 'github_code', data: attrs };
    case 'githubActivity':
      return { type: 'github_activity', data: attrs };
    case 'poll':
      return { type: 'poll', data: attrs };
    default:
      return null;
  }
}

type Reader = (value: unknown, name: string) => unknown;
const optional =
  (max: number): Reader =>
  (value, name) => {
    if (value === undefined || value === null) return '';
    if (typeof value !== 'string') throw new InputError(`${name} must be text.`);
    if (value.length > max) throw new InputError(`${name} can be up to ${max.toLocaleString('en')} characters.`);
    return value;
  };
const position: Reader = (value, name) => {
  const number = value ?? 50;
  if (typeof number !== 'number' || !(number >= 0 && number <= 100))
    throw new InputError(`${name} must be between 0 and 100.`);
  return number;
};
const line: Reader = (value, name) => {
  if (value === undefined || value === null) return undefined;
  if (!Number.isInteger(value) || Number(value) < 1) throw new InputError(`${name} must be a whole number from 1.`);
  return value;
};
const flag: Reader = (value, name) => {
  if (isSet(value) && value !== true) throw new InputError(`${name} must be on or off.`);
  return value === true;
};
const image: Reader = (value) => {
  if (typeof value !== 'string' || !safeReference(value))
    throw new InputError('An image needs an https:// address or a local path.');
  return value;
};
const fit: Reader = (value) => {
  if (isSet(value) && value !== 'cover' && value !== 'contain')
    throw new InputError('An image must either fill its frame or fit inside it.');
  return value === 'cover' ? 'cover' : 'contain';
};
const gallery: Reader = (value) => {
  if (!isSet(value)) return [];
  if (!Array.isArray(value) || !value.every(isObject)) throw new InputError('A gallery must be a list of images.');
  if (value.length > MAX_GALLERY_IMAGES) throw new InputError(`A gallery can have up to ${MAX_GALLERY_IMAGES} images.`);
  return value.map(({ src, alt, caption }) => ({
    src: image(src, 'src'),
    alt: optional(300)(alt, 'alt'),
    caption: optional(500)(caption, 'caption'),
  }));
};
/** A path from the root of a repository. `.` and `..` would change the GitHub address. */
export const isFilePath = (path: string) =>
  !path.includes('\\') && !path.split('/').some((part) => part === '.' || part === '..');
const filePath: Reader = (value, name) => {
  const path = optional(500)(value, name) as string;
  if (!isFilePath(path)) {
    throw new InputError('A file path must lead from the root of the repository, without . or .. parts.');
  }
  return path;
};

const repository: Reader = (value, name) => {
  const address = optional(200)(value, name) as string;
  if (address && !REPOSITORY.test(address)) throw new InputError('A repository must be written as owner/repository.');
  return address;
};

const storedId =
  (what: string): Reader =>
  (value) => {
    if (!isUuid(value)) throw new InputError(`Choose a ${what} that exists.`);
    // The database writes IDs in small letters, and compares them as text to find where something is used.
    return value.toLowerCase();
  };

/** Attributes of the nodes that ordinary rich text does not have. */
const BLOCK_NODES: Record<string, Record<string, Reader>> = {
  codeBlock: { language: optional(30), filename: optional(200), caption: optional(500), lineNumbers: flag },
  image: { src: image, alt: optional(300), caption: optional(500), fit, focalX: position, focalY: position },
  gallery: { images: gallery, caption: optional(500) },
  horizontalRule: { label: optional(120) },
  milestone: { title: optional(180), description: optional(2000), status: optional(40), targetDate: optional(40) },
  githubCode: {
    repo: repository,
    path: filePath,
    ref: optional(200),
    startLine: line,
    endLine: line,
    language: optional(30),
    lineNumbers: flag,
  },
  githubActivity: { repo: repository },
  sharedBlock: { id: storedId('block') },
  poll: { id: storedId('poll') },
};

/** Which nodes each text node may hold. Anything else would not show on the page. */
const INLINE = ['text', 'hardBreak'];
const TEXT_BLOCKS = ['paragraph', 'heading', 'bulletList', 'orderedList', 'blockquote', 'codeBlock', 'horizontalRule'];
const TEXT_CHILDREN: Record<string, readonly string[]> = {
  paragraph: INLINE,
  heading: INLINE,
  codeBlock: ['text'],
  bulletList: ['listItem'],
  orderedList: ['listItem'],
  listItem: TEXT_BLOCKS,
  blockquote: TEXT_BLOCKS,
  horizontalRule: [],
  text: [],
  hardBreak: [],
};
const MAX_DEPTH = 20;

const isObject = (value: unknown): value is Attributes =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const isSet = (value: unknown) => value !== undefined && value !== null && value !== '' && value !== false;
const quote = (value: unknown) => String(value).slice(0, 40);
const unsupported = (what: string, value: unknown) =>
  new InputError(`The text contains unsupported ${what}: ${quote(value)}.`);

/** Converts a value to the form that the page shows, or returns null when it cannot. */
const TEXT_ATTRIBUTES: Record<string, Record<string, (value: unknown) => unknown>> = {
  paragraph: { textAlign: (value) => (isSafeAlignment(value) ? value : null) },
  heading: {
    textAlign: (value) => (isSafeAlignment(value) ? value : null),
    level: (value) => (Number.isInteger(value) ? value : null),
  },
  orderedList: { start: (value) => (Number.isSafeInteger(value) && Number(value) > 0 ? value : null) },
  codeBlock: { language: (value) => (isSafeCodeLanguage(value) ? value : null) },
  textStyle: { fontFamily: normalizeFontFamily, fontSize: normalizeFontSize, color: normalizeColor },
};

function readAttributes(type: string, value: unknown) {
  const attrs: Attributes = {};
  for (const [name, attribute] of Object.entries(isObject(value) ? value : {})) {
    if (!isSet(attribute)) continue;
    const readers = TEXT_ATTRIBUTES[type] ?? {};
    if (!Object.hasOwn(readers, name)) throw unsupported('formatting', name);
    const accepted = readers[name](attribute);
    if (accepted === null) throw unsupported('formatting', attribute);
    attrs[name] = accepted;
  }
  return attrs;
}

function readMark(mark: unknown): RichTextMark {
  const { type, attrs } = isObject(mark) ? mark : {};
  if (type === 'link') {
    // The page sets the target and rel of a link itself.
    const href = isObject(attrs) ? attrs.href : null;
    if (!isSafeLink(href)) throw new InputError('A link must start with https://, http:// or mailto:.');
    return { type, attrs: { href } };
  }
  if (type === 'textStyle') return { type, attrs: readAttributes(type, attrs) };
  if (typeof type !== 'string' || !['bold', 'italic', 'underline', 'strike', 'code'].includes(type))
    throw unsupported('formatting', type);
  return { type };
}

/** Fails on anything the site cannot show, instead of removing it from the owner's text. */
function readTextNode(node: unknown, allowed: readonly string[], depth = 0): RichTextNode {
  if (!isObject(node)) throw new InputError('The text contains invalid content.');
  const { type, text: value, content = [], marks = [] } = node;
  if (typeof type !== 'string' || !allowed.includes(type)) throw unsupported('content', type);
  if (depth > MAX_DEPTH) throw new InputError('The text is nested too deeply.');
  if (!Array.isArray(content) || !Array.isArray(marks) || (type === 'text' && typeof value !== 'string')) {
    throw new InputError('The text contains invalid content.');
  }
  const attrs = readAttributes(type, node.attrs);
  return {
    type,
    ...(type === 'text' && { text: value as string }),
    ...(Object.keys(attrs).length > 0 && { attrs }),
    ...(marks.length > 0 && { marks: marks.map(readMark) }),
    ...(content.length > 0 && { content: content.map((child) => readTextNode(child, TEXT_CHILDREN[type], depth + 1)) }),
  };
}

export function readDocument(value: unknown): RichTextDocument {
  const document = value as RichTextDocument | null;
  if (document?.type !== 'doc' || !Array.isArray(document.content))
    throw new InputError('The text is not a valid document.');
  return { type: 'doc', content: document.content.map(readNode) };
}

/** The text of a shared block. It cannot hold another one, so a block never has to be looked up inside a block. */
export function readBlockDocument(value: unknown): RichTextDocument {
  const document = readDocument(value);
  if (document.content.some(({ type }) => type === 'sharedBlock'))
    throw new InputError('A block cannot contain another block.', 'document');
  // The list of where a poll is used looks into articles, not into blocks.
  if (document.content.some(({ type }) => type === 'poll'))
    throw new InputError('A block cannot contain a poll. Add the poll to the article.', 'document');
  return document;
}

function readNode(node: RichTextNode): RichTextNode {
  const readers = Object.hasOwn(BLOCK_NODES, String(node?.type)) ? BLOCK_NODES[String(node.type)] : undefined;
  // The last step sets the heading level that the page uses, because level 1 belongs to the page title.
  if (!readers) return parseRichText({ type: 'doc', content: [readTextNode(node, TEXT_BLOCKS)] })!.content[0];
  for (const [name, attribute] of Object.entries(node.attrs ?? {})) {
    if (isSet(attribute) && !Object.hasOwn(readers, name)) throw unsupported('setting', name);
  }
  const attrs = Object.fromEntries(
    Object.entries(readers)
      .map(([name, read]) => [name, read(node.attrs?.[name], name)])
      .filter(([, attribute]) => attribute !== undefined),
  );
  if (node.type !== 'codeBlock') return { type: node.type, attrs };
  for (const child of node.content ?? []) {
    if (child?.type !== 'text' || typeof child.text !== 'string')
      throw new InputError('A code block can only contain text.');
  }
  const code = plainText(node);
  if (code.length > 50_000) throw new InputError('A code block can be up to 50,000 characters.');
  return { type: 'codeBlock', attrs, content: plainNode(code) };
}
