import { safeReference } from './content';
import { InputError } from './input-error';
import { parseRichText, legacyParagraphs, type RichTextDocument, type RichTextNode } from './rich-text';
import { REPOSITORY, type ProjectBlock } from './projects';

/**
 * One document per article: ordinary rich text, plus these nodes at the top level.
 * The public page draws them with the same components as the earlier project blocks.
 */
type Block = Pick<ProjectBlock, 'type' | 'data'>;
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
      return [{
        type: 'codeBlock',
        attrs: {
          language: text(data.language), filename: text(data.filename), caption: text(data.caption),
          lineNumbers: data.lineNumbers === true,
        },
        content: plainNode(text(data.code)),
      }];
    case 'image':
      return [{
        type: 'image',
        attrs: {
          src: text(data.mediaReference), alt: text(data.alt), caption: text(data.caption),
          fit: data.fit === 'cover' ? 'cover' : 'contain',
          focalX: percentage(data.positionX), focalY: percentage(data.positionY),
        },
      }];
    case 'milestone':
      return [{ type: 'milestone', attrs: { ...data } }];
    case 'divider':
      return [{ type: 'horizontalRule', attrs: { label: text(data.label) } }];
    case 'github_code':
      return [{
        type: 'githubCode',
        attrs: { ...data, startLine: Number(data.startLine) || undefined, endLine: Number(data.endLine) || undefined },
      }];
    case 'github_activity':
      return [{ type: 'githubActivity', attrs: { ...data } }];
  }
}

function percentage(value: unknown) {
  const number = Number(value ?? 50);
  return Number.isFinite(number) ? Math.max(0, Math.min(100, number)) : 50;
}

/**
 * Splits a document into the blocks that the public page draws. Projects draw
 * headings and dividers as blocks of their own; News keeps them in the text.
 */
export function documentToBlocks(document: RichTextDocument, { headingBlocks = true } = {}): Block[] {
  const blocks: Block[] = [];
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

function nodeToBlock(node: RichTextNode): Block | null {
  const attrs: Attributes = node.attrs ?? {};
  switch (node.type) {
    case 'heading': {
      // A heading with its own formatting stays rich text, so that the formatting shows.
      const isPlain = !attrs.textAlign && (node.content ?? []).every((child) => child.type === 'text' && !child.marks?.length);
      return isPlain ? { type: 'title', data: { title: plainText(node), size: sizeOfLevel(attrs.level) } } : null;
    }
    case 'codeBlock':
      return { type: 'code', data: { ...attrs, language: attrs.language || 'other', code: plainText(node) } };
    case 'image':
      return {
        type: 'image',
        data: {
          mediaReference: attrs.src, alt: attrs.alt, caption: attrs.caption, fit: attrs.fit,
          positionX: attrs.focalX, positionY: attrs.focalY,
        },
      };
    case 'horizontalRule':
      return { type: 'divider', data: { label: attrs.label } };
    case 'milestone':
      return { type: 'milestone', data: attrs };
    case 'githubCode':
      return { type: 'github_code', data: attrs };
    case 'githubActivity':
      return { type: 'github_activity', data: attrs };
    default:
      return null;
  }
}

type Reader = (value: unknown, name: string) => unknown;
const optional = (max: number): Reader => (value, name) => {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new InputError(`${name} must be text.`);
  if (value.length > max) throw new InputError(`${name} can be up to ${max.toLocaleString('en')} characters.`);
  return value;
};
const position: Reader = (value, name) => {
  const number = value ?? 50;
  if (typeof number !== 'number' || !(number >= 0 && number <= 100)) throw new InputError(`${name} must be between 0 and 100.`);
  return number;
};
const line: Reader = (value, name) => {
  if (value === undefined || value === null) return undefined;
  if (!Number.isInteger(value) || Number(value) < 1) throw new InputError(`${name} must be a whole number from 1.`);
  return value;
};
const flag: Reader = (value) => value === true;
const image: Reader = (value) => {
  if (typeof value !== 'string' || !safeReference(value)) throw new InputError('An image needs an https:// address or a local path.');
  return value;
};
const fit: Reader = (value) => (value === 'cover' ? 'cover' : 'contain');

const repository: Reader = (value, name) => {
  const address = optional(200)(value, name) as string;
  if (address && !REPOSITORY.test(address)) throw new InputError('A repository must be written as owner/repository.');
  return address;
};

/** Attributes of the nodes that ordinary rich text does not have. */
const BLOCK_NODES: Record<string, Record<string, Reader>> = {
  codeBlock: { language: optional(30), filename: optional(200), caption: optional(500), lineNumbers: flag },
  image: { src: image, alt: optional(300), caption: optional(500), fit, focalX: position, focalY: position },
  horizontalRule: { label: optional(120) },
  milestone: { title: optional(180), description: optional(2000), status: optional(40), targetDate: optional(40) },
  githubCode: {
    repo: repository, path: optional(500), ref: optional(200), startLine: line, endLine: line,
    language: optional(30), lineNumbers: flag,
  },
  githubActivity: { repo: repository },
};

const TEXT_NODES = new Set([
  'paragraph', 'heading', 'hardBreak', 'text', 'bulletList', 'orderedList', 'listItem', 'blockquote', 'codeBlock',
  'horizontalRule',
]);
const TEXT_MARKS = new Set(['bold', 'italic', 'underline', 'strike', 'code', 'link', 'textStyle']);
const MAX_DEPTH = 20;

/** Fails on anything the site cannot show, instead of removing it from the owner's text. */
function assertText(node: unknown, depth = 0): asserts node is RichTextNode {
  if (!node || typeof node !== 'object' || Array.isArray(node)) throw new InputError('The text contains invalid content.');
  const { type, content, marks } = node as RichTextNode;
  if (typeof type !== 'string' || !TEXT_NODES.has(type)) throw new InputError(`The text contains unsupported content: ${String(type).slice(0, 40)}.`);
  if (depth > MAX_DEPTH) throw new InputError('The text is nested too deeply.');
  for (const mark of marks ?? []) {
    if (!TEXT_MARKS.has(String(mark?.type))) throw new InputError(`The text contains unsupported formatting: ${String(mark?.type).slice(0, 40)}.`);
  }
  if (content !== undefined && !Array.isArray(content)) throw new InputError('The text contains invalid content.');
  for (const child of content ?? []) assertText(child, depth + 1);
}

export function readDocument(value: unknown): RichTextDocument {
  const document = value as RichTextDocument | null;
  if (document?.type !== 'doc' || !Array.isArray(document.content)) throw new InputError('The text is not a valid document.');
  return { type: 'doc', content: document.content.map(readNode) };
}

function readNode(node: RichTextNode): RichTextNode {
  const readers = Object.hasOwn(BLOCK_NODES, String(node?.type)) ? BLOCK_NODES[String(node.type)] : undefined;
  if (!readers) {
    assertText(node);
    return parseRichText({ type: 'doc', content: [node] })!.content[0];
  }
  const attrs = Object.fromEntries(
    Object.entries(readers)
      .map(([name, read]) => [name, read(node.attrs?.[name], name)])
      .filter(([, attribute]) => attribute !== undefined),
  );
  if (node.type !== 'codeBlock') return { type: node.type, attrs };
  for (const child of node.content ?? []) {
    if (child?.type !== 'text' || typeof child.text !== 'string') throw new InputError('A code block can only contain text.');
  }
  const code = plainText(node);
  if (code.length > 50_000) throw new InputError('A code block can be up to 50,000 characters.');
  return { type: 'codeBlock', attrs, content: plainNode(code) };
}
