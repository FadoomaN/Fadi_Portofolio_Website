'use client';

import { Node, type Editor, type NodeViewProps } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import type { ReactNode } from 'react';

export type Attributes = Record<string, unknown>;

/** Keeps attributes when content is cut and pasted, as data-… on the copied element. */
export const attributes = (defaults: Attributes) =>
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

/** The parts of an article that ordinary text does not have. The site shows them only outside lists and quotes. */
export const section = (name: string, defaults: Attributes, view: (props: NodeViewProps) => ReactNode) =>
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

export function Frame({ name, props, children }: { name: string; props: NodeViewProps; children: ReactNode }) {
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

export type FieldProps = {
  label: string;
  value: unknown;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  max?: number;
  hint?: string;
};

export function Field({ label, value, onChange, type = 'text', placeholder, max, hint }: FieldProps) {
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
