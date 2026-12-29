// @vitest-environment jsdom
import { Editor, getSchema, type JSONContent } from '@tiptap/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { richTextExtensions } from '@/app/admin/rich-text-extensions';
import RichTextRenderer from '@/app/rich-text-renderer';
import { parseRichText } from '@/lib/rich-text';

function fromHtml(html: string) {
  const editor = new Editor({ extensions: richTextExtensions, content: html });
  const document = editor.getJSON();
  editor.destroy();
  return document;
}

/** What the editor shows after the document has been cleaned, saved and opened again. */
function reopen(document: JSONContent) {
  const editor = new Editor({ extensions: richTextExtensions, content: parseRichText(document) as JSONContent });
  const reopened = editor.getJSON();
  editor.destroy();
  return reopened;
}

const publicHtml = (document: JSONContent) => renderToStaticMarkup(<RichTextRenderer value={document} />);

test('every node and mark the editor can create survives saving', () => {
  const schema = getSchema(richTextExtensions);
  for (const type of Object.keys(schema.nodes)) {
    if (type === 'doc') continue;
    expect(parseRichText({ type: 'doc', content: [{ type }] })?.content, type).toHaveLength(1);
  }
  for (const type of Object.keys(schema.marks)) {
    const marks = [{ type, attrs: { href: 'https://example.com' } }];
    const saved = parseRichText({ type: 'doc', content: [{ type: 'text', text: 'x', marks }] });
    expect(saved?.content[0].marks, type).toHaveLength(1);
  }
});

test('pasted formatting is unchanged after saving and reopening', () => {
  const document = fromHtml(`
    <h1>Title</h1><h2>Two</h2><h3 style="text-align: center">Three</h3><h4>Four</h4><h6>Six</h6>
    <p><strong>bold</strong> <em>italic</em> <u>underline</u> <s>strike</s> <code>code</code>
      <a href="https://example.com">link</a>
      <span style="font-family: 'Courier New', monospace; font-size: 18pt; color: rgb(255, 0, 16)">styled</span></p>
    <ul><li><p>one</p></li></ul><ol start="4"><li><p>four</p></li></ol>
    <blockquote><p>quote</p></blockquote><hr>
    <pre><code class="language-cpp">int main() {\n  return 0;\n}</code></pre>`);
  expect(reopen(document)).toEqual(document);
});

test('a code block keeps its lines on the public page', () => {
  const document = fromHtml('<pre><code>a &lt; b\n  indented</code></pre>');
  expect(publicHtml(document)).toBe('<pre class="rich-text-code"><code>a &lt; b\n  indented</code></pre>');
});

test('a pasted level 1 heading becomes a level 2 heading with its text', () => {
  expect(publicHtml(fromHtml('<h1>Rover</h1>'))).toBe('<h2><span>Rover</span></h2>');
});

test('a heading saved earlier without a level is still shown', () => {
  const saved = { type: 'doc', content: [{ type: 'heading', content: [{ type: 'text', text: 'Rover' }] }] };
  expect(publicHtml(saved)).toBe('<h2><span>Rover</span></h2>');
  expect(reopen(saved).content?.[0]).toMatchObject({ type: 'heading', attrs: { level: 2 } });
});

test('unsafe links are removed and their text is kept', () => {
  const link = { type: 'text', text: 'click', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] };
  expect(publicHtml({ type: 'doc', content: [{ type: 'paragraph', content: [link] }] })).toBe(
    '<p><span>click</span></p>',
  );
  expect(JSON.stringify(fromHtml('<p><a href="javascript:alert(1)">click</a></p>'))).not.toContain('javascript');
});
