'use client';

import { useEffect, useRef, useState } from 'react';
import type { RichTextDocument } from '@/lib/rich-text';
import { AdminRequestError } from '../admin-request';
import ConflictChoice from '../components/conflict-choice';
import DeleteButton from '../components/delete-button';
import { openPath } from '../content/content-kinds';
import DocumentEditor from '../content/document-editor';
import { sameText } from '../content/draft-saver';
import { confirmDiscard, useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';
import { BLOCK_LIST, blockPath, deleteBlock, NAME_MAX, saveBlock, type SharedBlock } from './block-api';
import BlockUses from './block-uses';
import './blocks.css';

type Text = { name: string; document: RichTextDocument };

const BLANK: Text = { name: '', document: { type: 'doc', content: [{ type: 'paragraph' }] } };
const textOf = ({ name, document }: Text): Text => ({ name, document });

/** Nothing is saved while the owner types, because a saved block changes public pages at once. */
export default function BlockEditor({ id, stored }: { id: string; stored: SharedBlock | null }) {
  const [saved, setSaved] = useState(stored);
  const [text, setText] = useState(stored ? textOf(stored) : BLANK);
  // The text editor reads its document only when it opens, so it opens again for another version.
  const [opened, setOpened] = useState({ key: 0, document: text.document });
  // What is stored now, when it was changed in another tab or on another device.
  const [newer, setNewer] = useState<SharedBlock | null>(null);
  const action = useAction();
  const isDirty = !sameText(text, saved ? textOf(saved) : BLANK);
  useUnsavedChanges(isDirty);
  // The Save button is disabled by then, and the keyboard would start again from the top.
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (action.notice) message.current?.focus();
  }, [action.notice]);

  const edit = (changes: Partial<Text>) => {
    setText((current) => ({ ...current, ...changes }));
    action.clear();
  };
  const save = (updatedAt: string | null) =>
    void action.run(async () => {
      try {
        const block = await saveBlock(id, text, updatedAt);
        setSaved(block);
        setText(textOf(block));
        setNewer(null);
        if (!stored) openPath(blockPath(id));
        return 'Saved.';
      } catch (reason) {
        if (!(reason instanceof AdminRequestError) || reason.code !== 'conflict' || !reason.current) throw reason;
        setNewer(reason.current as SharedBlock);
      }
    });
  const showNewer = (block: SharedBlock) => {
    setSaved(block);
    setText(textOf(block));
    setOpened(({ key }) => ({ key: key + 1, document: block.document }));
    setNewer(null);
  };
  const remove = () =>
    void action.run(async () => {
      await deleteBlock(id);
      openPath(BLOCK_LIST);
    });

  const usedOn = saved?.usedOn ?? [];
  const publicPages = usedOn.filter(({ state }) => state === 'public').length;
  return (
    <div className="content-editor">
      <header className="content-bar">
        <button type="button" className="content-back" onClick={() => confirmDiscard() && openPath(BLOCK_LIST)}>
          ← Blocks
        </button>
        <p className="content-state">
          <strong>Reusable block</strong> <span>{isDirty ? 'Unsaved changes' : saved ? 'Saved' : 'Not saved yet'}</span>
        </p>
        <div className="content-actions">
          {saved && (
            <DeleteButton
              kind="block"
              title={saved.name}
              consequence="is deleted, and this can’t be undone. An earlier version of a page that had it comes back without it."
              disabled={action.busy || usedOn.length > 0}
              onDelete={remove}
            />
          )}
          <button
            type="button"
            className="admin-button is-primary"
            disabled={action.busy || !isDirty || Boolean(newer)}
            onClick={() => save(saved?.updatedAt ?? null)}
          >
            {action.busy ? 'Working…' : saveLabel(publicPages)}
          </button>
        </div>
      </header>
      {newer && <ConflictChoice onKeep={() => save(newer.updatedAt)} onUseOther={() => showNewer(newer)} />}
      {action.error && (
        <p className="content-message is-problem" role="alert">
          {action.error}
        </p>
      )}
      <p
        className={action.notice ? 'content-message' : 'content-message is-empty'}
        role="status"
        ref={message}
        tabIndex={-1}
      >
        {action.notice}
      </p>
      {/* Nothing is typed into a version that the answer replaces. */}
      <div className="content-columns has-panel block-columns" inert={action.busy}>
        <div className="content-document">
          <DocumentEditor
            key={opened.key}
            initial={opened.document}
            isBlock
            onChange={(document) => edit({ document })}
          >
            <input
              className="content-title"
              aria-label="Name"
              aria-invalid={Boolean(action.problemOf('name'))}
              placeholder="Name, which only you see"
              maxLength={NAME_MAX}
              value={text.name}
              onChange={(event) => edit({ name: event.target.value })}
            />
          </DocumentEditor>
        </div>
        <aside className="content-panel" aria-label="Where it is used">
          <h2>Where it is used</h2>
          <BlockUses uses={usedOn} />
          <p className="content-quiet">Saving replaces the text everywhere. A block has no earlier versions.</p>
        </aside>
      </div>
    </div>
  );
}

function saveLabel(publicPages: number) {
  if (!publicPages) return 'Save';
  return publicPages === 1 ? 'Save and change 1 public page' : `Save and change ${publicPages} public pages`;
}
