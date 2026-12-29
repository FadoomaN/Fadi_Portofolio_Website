import { describe, expect, test } from 'vitest';
import { blocksToDocument, documentToBlocks, plainText, readDocument } from '@/lib/content-document';
import { PROJECT_BLOCK_DEFAULTS, PROJECT_BLOCK_TYPES, type ProjectBlock } from '@/lib/projects';

type Block = Pick<ProjectBlock, 'type' | 'data'>;
const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const doc = (...content: object[]) => ({ type: 'doc' as const, content });

const blocks: Block[] = [
  { type: 'title', data: { title: 'Wiring', subtitle: '', size: 'medium' } },
  { type: 'text', data: { richText: doc({ type: 'paragraph', content: [{ type: 'text', text: 'Bold', marks: [{ type: 'bold' }] }] }) } },
  { type: 'code', data: { language: 'cpp', filename: 'main.cpp', caption: 'Setup', lineNumbers: true, code: 'int a;\n\n  int b;' } },
  { type: 'image', data: { mediaReference: '/board.png', alt: 'Board', caption: 'Rev A', fit: 'cover', positionX: 0, positionY: 100 } },
  { type: 'divider', data: { label: 'PART TWO' } },
  { type: 'milestone', data: { title: 'First run', description: 'It moves', status: 'DONE', targetDate: '2026-03-01' } },
  { type: 'github_code', data: { repo: 'owner/robot', path: 'src/main.c', ref: 'main', startLine: 1, endLine: 20, language: 'c', lineNumbers: false } },
  { type: 'github_activity', data: { repo: 'owner/robot' } },
];

describe('existing blocks', () => {
  test('come back unchanged after conversion, checking and drawing', () => {
    const drawn = documentToBlocks(readDocument(blocksToDocument(blocks)));
    drawn.forEach((block, index) => expect(block).toMatchObject({
      type: blocks[index].type, data: index === 0 ? { title: 'Wiring', size: 'medium' } : blocks[index].data,
    }));
    expect(drawn).toHaveLength(blocks.length);
  });

  test('a subtitle and unformatted text are kept as paragraphs', () => {
    const converted = blocksToDocument([
      { type: 'title', data: { title: 'A', subtitle: 'B' } },
      { type: 'text', data: { text: 'one\n\ntwo' } },
    ]);
    expect(converted.content.map(plainText)).toEqual(['A', 'B', 'one', 'two']);
  });

  test.each(PROJECT_BLOCK_TYPES.filter((type) => type !== 'image'))('a new, empty %s block can be opened', (type) => {
    expect(() => readDocument(blocksToDocument([{ type, data: PROJECT_BLOCK_DEFAULTS[type] }]))).not.toThrow();
  });
});

test('News keeps headings and rules inside the text', () => {
  const heading = { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Title' }] };
  const document = doc(paragraph('a'), heading, { type: 'horizontalRule' }, paragraph('b'));
  expect(documentToBlocks(document, { headingBlocks: false })).toHaveLength(1);
  expect(documentToBlocks(document).map((block) => block.type)).toEqual(['text', 'title', 'divider', 'text']);
});

test('a formatted heading keeps its formatting', () => {
  const heading = { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'T', marks: [{ type: 'italic' }] }] };
  expect(documentToBlocks(doc(heading))).toEqual([{ type: 'text', data: { richText: doc(heading) } }]);
});

describe('checking a document', () => {
  test.each([
    ['an unknown node', doc({ type: 'iframe' }), 'unsupported content: iframe'],
    ['an unknown node inside text', doc({ type: 'blockquote', content: [{ type: 'image' }] }), 'unsupported content: image'],
    ['unknown formatting', doc({ type: 'paragraph', content: [{ type: 'text', text: 'a', marks: [{ type: 'glow' }] }] }), 'unsupported formatting: glow'],
    ['a script address', doc({ type: 'image', attrs: { src: 'javascript:alert(1)' } }), 'https:// address'],
    ['an image without an address', doc({ type: 'image' }), 'https:// address'],
    ['a position outside the image', doc({ type: 'image', attrs: { src: '/a.png', focalX: 101 } }), 'between 0 and 100'],
    ['a bad repository', doc({ type: 'githubCode', attrs: { repo: '../secret' } }), 'owner/repository'],
    ['content that is not a node', doc(null as unknown as object), 'invalid content'],
    ['something that is not a document', 'text', 'not a valid document'],
  ])('refuses %s', (_, value, message) => {
    expect(() => readDocument(value)).toThrow(message);
  });

  test('refuses endless nesting', () => {
    let node: object = paragraph('deep');
    for (let level = 0; level < 30; level += 1) node = { type: 'blockquote', content: [node] };
    expect(() => readDocument(doc(node))).toThrow('nested too deeply');
  });
});
