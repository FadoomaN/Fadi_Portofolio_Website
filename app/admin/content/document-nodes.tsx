'use client';

import { Node, type Editor, type NodeViewProps } from '@tiptap/core';
import CodeBlock from '@tiptap/extension-code-block';
import Document from '@tiptap/extension-document';
import HorizontalRule from '@tiptap/extension-horizontal-rule';
import { ListItem, OrderedList } from '@tiptap/extension-list';
import StarterKit from '@tiptap/starter-kit';
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import { useState, type ReactNode } from 'react';
import { safeReference } from '@/lib/content';
import { isFilePath } from '@/lib/content-document';
import { PROJECT_CODE_LANGUAGES, REPOSITORY } from '@/lib/projects';
import { SelectField } from '../components/field';
import ImageField from '../components/image-field';
import ProjectCodeEditor from '../project-code-editor';
import { richTextExtensions } from '../rich-text-extensions';

type Attributes = Record<string, unknown>;

/** Keeps attributes when content is cut and pasted, as data-… on the copied element. */
const attributes = (defaults: Attributes) =>
  Object.fromEntries(
    Object.entries(defaults).map(([name, fallback]) => [
      name,
      {
        default: fallback,
        parseHTML: (element: HTMLElement) => {
          try {
            return JSON.parse(element.getAttribute(`data-${name}`) ?? '') as unknown;
          } catch {
            return fallback;
          }
        },
        renderHTML: (values: Attributes) => ({ [`data-${name}`]: JSON.stringify(values[name]) }),
      },
    ]),
  );

export const IMAGE_DEFAULTS = { src: '', alt: '', caption: '', fit: 'contain', focalX: 50, focalY: 50 };

/** The parts of an article that ordinary text does not have. The site shows them only outside lists and quotes. */
const section = (name: string, defaults: Attributes, view: (props: NodeViewProps) => ReactNode) =>
  Node.create({
    name,
    group: 'section',
    atom: true,
    addAttributes: () => attributes(defaults),
    parseHTML: () => [{ tag: `div[data-section="${name}"]` }],
    renderHTML: ({ HTMLAttributes }) => ['div', { 'data-section': name, ...HTMLAttributes }],
    addNodeView: () => ReactNodeViewRenderer(view),
  });

/** Moves a part of the article past the one before or after it. */
export function moveSection(editor: Editor, position: number, direction: -1 | 1) {
  const { doc, tr } = editor.state;
  const place = doc.resolve(position);
  const index = place.index();
  const other = index + direction;
  if (place.depth > 0 || other < 0 || other >= doc.childCount) return false;
  const node = doc.child(index);
  const distance = doc.child(other).nodeSize * direction;
  editor.view.dispatch(
    tr
      .delete(position, position + node.nodeSize)
      .insert(position + distance, node)
      .scrollIntoView(),
  );
  return true;
}

function Frame({ name, props, children }: { name: string; props: NodeViewProps; children: ReactNode }) {
  const { editor, getPos, deleteNode, selected } = props;
  const move = (direction: -1 | 1) => {
    const position = getPos();
    if (position !== undefined) moveSection(editor, position, direction);
  };
  return (
    <NodeViewWrapper className={`document-section${selected ? ' is-selected' : ''}`}>
      <div className="document-section-bar" contentEditable={false}>
        <strong>{name}</strong>
        <button type="button" aria-label={`Move ${name.toLowerCase()} up`} title="Move up" onClick={() => move(-1)}>
          ↑
        </button>
        <button type="button" aria-label={`Move ${name.toLowerCase()} down`} title="Move down" onClick={() => move(1)}>
          ↓
        </button>
        <button type="button" onClick={deleteNode}>
          Remove
        </button>
      </div>
      {children}
    </NodeViewWrapper>
  );
}

type FieldProps = {
  label: string;
  value: unknown;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  max?: number;
  hint?: string;
};

function Field({ label, value, onChange, type = 'text', placeholder, max, hint }: FieldProps) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      <input
        type={type}
        value={String(value ?? '')}
        placeholder={placeholder}
        maxLength={max}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <small>{hint}</small>}
    </label>
  );
}

function LanguageField({ value, onChange }: { value: unknown; onChange: (value: string) => void }) {
  const current = String(value || 'other');
  const isKnown = PROJECT_CODE_LANGUAGES.some((language) => language === current);
  return (
    <label className="admin-field">
      <span>Language</span>
      <select value={current} onChange={(event) => onChange(event.target.value)}>
        {!isKnown && <option>{current}</option>}
        {PROJECT_CODE_LANGUAGES.map((language) => (
          <option key={language}>{language}</option>
        ))}
      </select>
    </label>
  );
}

function LineNumbersField({ value, onChange }: { value: unknown; onChange: (value: boolean) => void }) {
  return (
    <label className="admin-check">
      <input type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />
      Line numbers
    </label>
  );
}

type CheckedFieldProps = FieldProps & { isValid: (value: string) => boolean; clean?: (value: string) => string };

/** The server refuses a draft with a half-typed address, so the text joins the document only when it is valid. */
function CheckedField({ value, hint, isValid, clean = (typed) => typed, onChange, ...rest }: CheckedFieldProps) {
  const [typed, setTyped] = useState(String(value ?? ''));
  const isAccepted = (text: string) => !text || isValid(text);
  return (
    <Field
      {...rest}
      value={typed}
      hint={isAccepted(typed) ? undefined : `${hint} Not saved yet.`}
      onChange={(next) => {
        const text = clean(next);
        setTyped(text);
        if (isAccepted(text)) onChange(text);
      }}
    />
  );
}

function RepositoryField({ value, onChange }: { value: unknown; onChange: (value: string) => void }) {
  return (
    <CheckedField
      label="Repository"
      value={value}
      placeholder="The project’s own repository"
      max={200}
      hint="Write it as owner/repository."
      isValid={(address) => REPOSITORY.test(address)}
      onChange={onChange}
      clean={(typed) =>
        typed
          .trim()
          .replace(/^https:\/\/github\.com\//, '')
          .replace(/\/$/, '')
      }
    />
  );
}

/** Code and dividers inside a list or quote have no settings of their own on the page. */
function isNested({ editor, getPos }: NodeViewProps) {
  const position = getPos();
  return position !== undefined && editor.state.doc.resolve(position).depth > 0;
}

const lineNumber = (value: string) => {
  const number = Number.parseInt(value, 10);
  return number > 0 ? number : null;
};

function CodeView(props: NodeViewProps) {
  const { node, updateAttributes, editor, getPos } = props;
  const { attrs } = node;
  const setCode = (code: string) => {
    const position = getPos();
    const stored = position === undefined ? null : editor.state.doc.nodeAt(position);
    if (position === undefined || !stored || stored.textContent === code) return;
    const { tr, schema } = editor.state;
    editor.view.dispatch(
      tr.replaceWith(position + 1, position + 1 + stored.content.size, code ? schema.text(code) : []),
    );
  };
  return (
    <Frame name="Code" props={props}>
      <div className="document-section-fields" contentEditable={false}>
        <LanguageField value={attrs.language} onChange={(language) => updateAttributes({ language })} />
        {!isNested(props) && (
          <>
            <Field
              label="File name"
              value={attrs.filename}
              max={200}
              onChange={(filename) => updateAttributes({ filename })}
            />
            <Field
              label="Caption"
              value={attrs.caption}
              max={500}
              onChange={(caption) => updateAttributes({ caption })}
            />
            <LineNumbersField value={attrs.lineNumbers} onChange={(lineNumbers) => updateAttributes({ lineNumbers })} />
          </>
        )}
      </div>
      {/* The article's own copy of the text. The code editor shows it instead. */}
      <NodeViewContent hidden />
      <div contentEditable={false}>
        <ProjectCodeEditor value={node.textContent} language={String(attrs.language || 'other')} onChange={setCode} />
      </div>
    </Frame>
  );
}

function ImageView(props: NodeViewProps) {
  const {
    node: { attrs },
    updateAttributes,
  } = props;
  const isCropped = attrs.fit === 'cover';
  return (
    <Frame name="Image" props={props}>
      <div contentEditable={false}>
        <div className="document-section-fields">
          <div className="is-wide">
            <ImageField
              label="Image"
              isRequired
              shapes={isCropped ? ['wide'] : []}
              value={{ src: attrs.src, alt: attrs.alt, focalX: attrs.focalX, focalY: attrs.focalY }}
              onChange={(image) => {
                if (image) updateAttributes(image);
              }}
            />
          </div>
          <Field
            label="Caption"
            value={attrs.caption}
            max={500}
            onChange={(caption) => updateAttributes({ caption })}
          />
          <SelectField
            label="Size"
            value={attrs.fit}
            options={[
              ['contain', 'Show the whole image'],
              ['cover', 'Fill the frame, may crop'],
            ]}
            onChange={(fit) => updateAttributes({ fit })}
          />
        </div>
      </div>
    </Frame>
  );
}

function MilestoneView(props: NodeViewProps) {
  const {
    node: { attrs },
    updateAttributes,
  } = props;
  return (
    <Frame name="Milestone" props={props}>
      <div className="document-section-fields" contentEditable={false}>
        <Field label="Title" value={attrs.title} max={180} onChange={(title) => updateAttributes({ title })} />
        <Field label="Status" value={attrs.status} max={40} onChange={(status) => updateAttributes({ status })} />
        <Field
          label="Target date"
          value={attrs.targetDate}
          max={40}
          onChange={(targetDate) => updateAttributes({ targetDate })}
        />
        <label className="admin-field is-wide">
          <span>Description</span>
          <textarea
            rows={3}
            maxLength={2000}
            value={attrs.description}
            onChange={(event) => updateAttributes({ description: event.target.value })}
          />
        </label>
      </div>
    </Frame>
  );
}

function GitHubCodeView(props: NodeViewProps) {
  const {
    node: { attrs },
    updateAttributes,
  } = props;
  return (
    <Frame name="Code from GitHub" props={props}>
      <div className="document-section-fields" contentEditable={false}>
        <RepositoryField value={attrs.repo} onChange={(repo) => updateAttributes({ repo })} />
        <CheckedField
          label="File"
          value={attrs.path}
          max={500}
          placeholder="src/main.c"
          hint="Write the path from the root of the repository."
          isValid={isFilePath}
          onChange={(path) => updateAttributes({ path })}
        />
        <Field label="Branch or commit" value={attrs.ref} max={200} onChange={(ref) => updateAttributes({ ref })} />
        <LanguageField value={attrs.language} onChange={(language) => updateAttributes({ language })} />
        <Field
          label="First line"
          type="number"
          value={attrs.startLine}
          onChange={(value) => updateAttributes({ startLine: lineNumber(value) })}
        />
        <Field
          label="Last line"
          type="number"
          value={attrs.endLine}
          onChange={(value) => updateAttributes({ endLine: lineNumber(value) })}
        />
        <LineNumbersField value={attrs.lineNumbers} onChange={(lineNumbers) => updateAttributes({ lineNumbers })} />
      </div>
    </Frame>
  );
}

function GitHubActivityView(props: NodeViewProps) {
  return (
    <Frame name="Latest GitHub commits" props={props}>
      <div className="document-section-fields" contentEditable={false}>
        <RepositoryField value={props.node.attrs.repo} onChange={(repo) => props.updateAttributes({ repo })} />
      </div>
    </Frame>
  );
}

function DividerView(props: NodeViewProps) {
  return (
    <Frame name="Divider" props={props}>
      {!isNested(props) && (
        <div className="document-section-fields" contentEditable={false}>
          <Field
            label="Text on the divider"
            value={props.node.attrs.label}
            max={120}
            onChange={(label) => props.updateAttributes({ label })}
          />
        </div>
      )}
    </Frame>
  );
}

const ArticleDocument = Document.extend({ content: '(block | section)+' });

// The code editor inside the view handles the text, so the cursor of the article never enters it.
const ArticleCode = CodeBlock.extend({
  atom: true,
  addAttributes() {
    return { ...this.parent?.(), ...attributes({ filename: '', caption: '', lineNumbers: false }) };
  },
  addNodeView: () => ReactNodeViewRenderer(CodeView),
});

const ArticleDivider = HorizontalRule.extend({
  addAttributes: () => attributes({ label: '' }),
  addNodeView: () => ReactNodeViewRenderer(DividerView),
});

// The page numbers every list the same way, so a pasted list with letters becomes an ordinary one.
const ArticleOrderedList = OrderedList.extend({
  addAttributes() {
    const { start } = this.parent?.() as Attributes;
    return { start };
  },
});

// Pasted lists can start an item with a heading or a quote, and the page shows that.
const ArticleListItem = ListItem.extend({ content: 'block+' });

const ArticleImage = section('image', IMAGE_DEFAULTS, ImageView).extend({
  parseHTML() {
    return [
      ...(this.parent?.() ?? []),
      // Pasted from a web page. Images without a public address, such as data:, can't be saved.
      {
        tag: 'img[src]',
        getAttrs: (element: HTMLElement) => {
          const src = safeReference(element.getAttribute('src') ?? '');
          return src ? { ...IMAGE_DEFAULTS, src, alt: element.getAttribute('alt') ?? '' } : false;
        },
      },
    ];
  },
});

export const GITHUB_CODE_DEFAULTS = {
  repo: '',
  path: '',
  ref: 'main',
  startLine: null,
  endLine: null,
  language: 'c',
  lineNumbers: true,
};

export const documentExtensions = [
  StarterKit.configure({
    document: false,
    codeBlock: false,
    horizontalRule: false,
    heading: false,
    link: false,
    orderedList: false,
    listItem: false,
  }),
  ...richTextExtensions.filter(({ name }) => name !== StarterKit.name),
  ArticleDocument,
  ArticleCode,
  ArticleDivider,
  ArticleOrderedList,
  ArticleListItem,
  ArticleImage,
  section('milestone', { title: '', description: '', status: 'PLANNED', targetDate: '' }, MilestoneView),
  section('githubCode', GITHUB_CODE_DEFAULTS, GitHubCodeView),
  section('githubActivity', { repo: '' }, GitHubActivityView),
];
