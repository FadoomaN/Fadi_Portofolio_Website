'use client';

import { useEffect, useRef, useState } from 'react';
import { confirmDiscard } from '../unsaved-changes';
import { findShortcut, SHORTCUT_GROUPS } from './shortcut-list';
import './shortcuts.css';

const SECOND_KEY_WITHIN_MS = 1500;

/** Keys for the owner, who is signed in by now. Ctrl and / shows them all. */
export default function Shortcuts() {
  const [isListOpen, setListOpen] = useState(false);

  useEffect(() => {
    let first = { key: '', at: 0 };
    const onKeyDown = (event: KeyboardEvent) => {
      // A dialog, such as a question about deletion, needs its answer first.
      if (event.repeat || document.querySelector('dialog[open]')) return;
      if ((event.ctrlKey || event.metaKey) && event.key === '/') {
        event.preventDefault();
        setListOpen(true);
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || isWriting(event.target)) return;

      const key = event.key.toLowerCase();
      const isInTime = event.timeStamp - first.at < SECOND_KEY_WITHIN_MS;
      const shortcut = isInTime ? findShortcut(first.key, key) : undefined;
      first = shortcut ? { key: '', at: 0 } : { key, at: event.timeStamp };
      if (!shortcut) return;
      event.preventDefault();
      if (confirmDiscard()) shortcut.open();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return isListOpen ? <ShortcutList onClose={() => setListOpen(false)} /> : null;
}

const isWriting = (target: EventTarget | null) =>
  target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable]'));

function ShortcutList({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="admin-dialog shortcut-list" aria-label="Keyboard shortcuts" onClose={onClose}>
      <h2>Keyboard shortcuts</h2>
      <p>Press the two keys one after the other, outside a text field.</p>
      <div className="shortcut-groups">
        {SHORTCUT_GROUPS.map((group) => (
          <section key={group.key} aria-label={group.name}>
            <h3>{group.name}</h3>
            <dl>
              {group.shortcuts.map(({ key, name }) => (
                <div key={key}>
                  <dt>{name}</dt>
                  <dd>
                    <kbd>{group.key.toUpperCase()}</kbd> <kbd>{key.toUpperCase()}</kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p>Type “edit” on a page of the website to open that page here.</p>
      <div className="admin-dialog-actions">
        <button type="button" className="admin-button" onClick={() => dialog.current?.close()}>
          Close
        </button>
      </div>
    </dialog>
  );
}
