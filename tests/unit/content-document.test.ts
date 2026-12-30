import { describe, expect, test } from 'vitest';
import {
  blocksToDocument,
  documentToBlocks,
  paragraphs,
  plainText,
  readBlockDocument,
  readDocument,
} from '@/lib/content-document';
import { PROJECT_BLOCK_TYPES, type ProjectBlock, type ProjectBlockType } from '@/lib/projects';

/** What the earlier project editor saved for a block that was added and not filled in. */
const EMPTY_BLOCKS: Record<ProjectBlockType, Record<string, unknown>> = {
  title: { title: 'Section title', subtitle: '', size: 'large' },
  text: {
    text: '',
    richText: { type: 'doc', content: [{ type: 'paragraph' }] },
  },
  code: {
    language: 'cpp',
    filename: '',
    code: '',
    caption: '',
    lineNumbers: false,
  },
  image: {
    mediaReference: '',
    alt: '',
    caption: '',
    positionX: 50,
    positionY: 50,
    fit: 'contain',
  },
  milestone: { title: '', description: '', status: 'PLANNED', targetDate: '' },
  divider: { label: '' },
  github_code: {
    repo: '',
    path: '',
    ref: 'main',
    startLine: 1,
    endLine: 100,
    language: 'cpp',
    lineNumbers: false,
  },
  github_activity: { repo: '' },
};

type Block = Pick<ProjectBlock, 'type' | 'data'>;
const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const doc = (...content: object[]) => ({ type: 'doc' as const, content });

const blocks: Block[] = [
  { type: 'title', data: { title: 'Wiring', subtitle: '', size: 'medium' } },
  {
    type: 'text',
    data: {
      richText: doc({ type: 'paragraph', content: [{ type: 'text', text: 'Bold', marks: [{ type: 'bold' }] }] }),
    },
  },
  {
    type: 'code',
    data: { language: 'cpp', filename: 'main.cpp', caption: 'Setup', lineNumbers: true, code: 'int a;\n\n  int b;' },
  },
  {
    type: 'image',
    data: { mediaReference: '/board.png', alt: 'Board', caption: 'Rev A', fit: 'cover', positionX: 0, positionY: 100 },
  },
  { type: 'divider', data: { label: 'PART TWO' } },
  {
    type: 'milestone',
    data: { title: 'First run', description: 'It moves', status: 'DONE', targetDate: '2026-03-01' },
  },
  {
    type: 'github_code',
    data: {
      repo: 'owner/robot',
      path: 'src/main.c',
      ref: 'main',
      startLine: 1,
      endLine: 20,
      language: 'c',
      lineNumbers: false,
    },
  },
  { type: 'github_activity', data: { repo: 'owner/robot' } },
];

describe('existing blocks', () => {
  test('come back unchanged after conversion, checking and drawing', () => {
    const drawn = documentToBlocks(readDocument(blocksToDocument(blocks)));
    drawn.forEach((block, index) =>
      expect(block).toMatchObject({
        type: blocks[index].type,
        data: index === 0 ? { title: 'Wiring', size: 'medium' } : blocks[index].data,
      }),
    );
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
    expect(() => readDocument(blocksToDocument([{ type, data: EMPTY_BLOCKS[type] }]))).not.toThrow();
  });
});

test('an article without formatting keeps its paragraphs', () => {
  expect(paragraphs(doc(paragraph('one'), { type: 'horizontalRule' }, paragraph('two')))).toBe('one\n\ntwo');
});

test('News keeps headings and rules inside the text', () => {
  const heading = { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Title' }] };
  const document = doc(paragraph('a'), heading, { type: 'horizontalRule' }, paragraph('b'));
  expect(documentToBlocks(document, { headingBlocks: false })).toHaveLength(1);
  expect(documentToBlocks(document).map((block) => block.type)).toEqual(['text', 'title', 'divider', 'text']);
});

test('a formatted heading keeps its formatting', () => {
  const heading = {
    type: 'heading',
    attrs: { level: 2 },
    content: [{ type: 'text', text: 'T', marks: [{ type: 'italic' }] }],
  };
  expect(documentToBlocks(doc(heading))).toEqual([{ type: 'text', data: { richText: doc(heading) } }]);
});

const marked = (mark: object) => doc({ type: 'paragraph', content: [{ type: 'text', text: 'a', marks: [mark] }] });

describe('checking a document', () => {
  test('keeps what the editor writes, in the form that the page shows', () => {
    const style = (attrs: object) => marked({ type: 'textStyle', attrs });
    expect(readDocument(style({ color: 'rgb(1, 2, 3)', fontFamily: '"Georgia", serif', fontSize: '12pt' }))).toEqual(
      style({ color: '#010203', fontFamily: 'Georgia', fontSize: '16px' }),
    );
    expect(
      readDocument(
        marked({ type: 'link', attrs: { href: 'https://a.example', target: '_blank', rel: 'nofollow', class: null } }),
      ),
    ).toEqual(marked({ type: 'link', attrs: { href: 'https://a.example' } }));
    const list = doc({
      type: 'orderedList',
      attrs: { start: 3 },
      content: [{ type: 'listItem', content: [paragraph('a')] }],
    });
    expect(readDocument(list)).toEqual(list);
    expect(
      readDocument(
        doc({ type: 'heading', attrs: { level: 1, textAlign: null }, content: [{ type: 'text', text: 'A' }] }),
      ).content[0].attrs,
    ).toEqual({ level: 2 });
  });

  test.each([
    ['an unknown node', doc({ type: 'iframe' }), 'unsupported content: iframe'],
    [
      'an unknown node inside text',
      doc({ type: 'blockquote', content: [{ type: 'image' }] }),
      'unsupported content: image',
    ],
    [
      'unknown formatting',
      doc({ type: 'paragraph', content: [{ type: 'text', text: 'a', marks: [{ type: 'glow' }] }] }),
      'unsupported formatting: glow',
    ],
    ['a script address', doc({ type: 'image', attrs: { src: 'javascript:alert(1)' } }), 'https:// address'],
    ['an image without an address', doc({ type: 'image' }), 'https:// address'],
    [
      'an image description that is too long',
      doc({ type: 'image', attrs: { src: '/a.png', alt: 'a'.repeat(301) } }),
      '300 characters',
    ],
    [
      'a position outside the image',
      doc({ type: 'image', attrs: { src: '/a.png', focalX: 101 } }),
      'between 0 and 100',
    ],
    ['a bad repository', doc({ type: 'githubCode', attrs: { repo: '../secret' } }), 'owner/repository'],
    ['a link without a full address', marked({ type: 'link', attrs: { href: '/about' } }), 'must start with https://'],
    [
      'a font the site does not have',
      marked({ type: 'textStyle', attrs: { fontFamily: 'Verdana' } }),
      'formatting: Verdana',
    ],
    [
      'a style the site does not have',
      marked({ type: 'textStyle', attrs: { backgroundColor: 'red' } }),
      'formatting: backgroundColor',
    ],
    ['marks that are not a list', doc({ type: 'paragraph', marks: {} }), 'invalid content'],
    ['an unknown alignment', doc({ type: 'paragraph', attrs: { textAlign: 'start' } }), 'formatting: start'],
    [
      'a file name on a code block in a list',
      doc({ type: 'blockquote', content: [{ type: 'codeBlock', attrs: { filename: 'a.c' } }] }),
      'formatting: filename',
    ],
    ['text outside a paragraph', doc({ type: 'text', text: 'a' }), 'unsupported content: text'],
    ['a list without items', doc({ type: 'bulletList', content: [paragraph('a')] }), 'unsupported content: paragraph'],
    ['an unknown image setting', doc({ type: 'image', attrs: { src: '/a.png', width: 100 } }), 'setting: width'],
    [
      'a path out of the repository',
      doc({ type: 'githubCode', attrs: { repo: 'owner/robot', path: 'src/../../x' } }),
      'file path',
    ],
    [
      'a path with backslashes',
      doc({ type: 'githubCode', attrs: { repo: 'owner/robot', path: '..\\x' } }),
      'file path',
    ],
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

test('a gallery only takes images with a safe address', () => {
  const gallery = (images: unknown) =>
    readDocument({ type: 'doc', content: [{ type: 'gallery', attrs: { images } }] }).content[0].attrs;
  expect(gallery([{ src: '/a.png', extra: 'x' }])).toEqual({
    images: [{ src: '/a.png', alt: '', caption: '' }],
    caption: '',
  });
  expect(() => gallery([{ src: 'javascript:alert(1)' }])).toThrow('https://');
  expect(() => gallery('one')).toThrow('list of images');
  expect(() => gallery(Array(31).fill({ src: '/a.png' }))).toThrow('up to 30');
});

describe('a shared block', () => {
  const ID = 'A0000000-0000-4000-8000-000000000001';
  const block = (id: unknown) => ({ type: 'sharedBlock', attrs: { id } });

  test('is kept in an article, with its ID as the database writes it', () => {
    expect(readDocument(doc(block(ID))).content).toEqual([block(ID.toLowerCase())]);
  });

  test('needs an ID, and stands on its own', () => {
    expect(() => readDocument(doc(block('x')))).toThrow('Choose a block');
    expect(() => readDocument(doc({ type: 'blockquote', content: [block(ID)] }))).toThrow('unsupported content');
  });

  test('cannot contain another block', () => {
    expect(readBlockDocument(doc(paragraph('a'))).content).toHaveLength(1);
    expect(() => readBlockDocument(doc(block(ID)))).toThrow('cannot contain another block');
  });
});
