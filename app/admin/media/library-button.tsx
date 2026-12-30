'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import '../content/content.css';
import './media.css';
import type { MediaItem } from './media-api';
import MediaBrowser from './media-browser';

type Choose = (item: MediaItem) => void;

export default function LibraryButton({ disabled, onChoose }: { disabled?: boolean; onChoose: Choose }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="admin-button" disabled={disabled} onClick={() => setOpen(true)}>
        Choose from the library
      </button>
      {open && <LibraryDialog onChoose={onChoose} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Stands outside the form or text that opened it, so that Enter and typing stay in the dialog. */
export function LibraryDialog({ onChoose, onClose }: { onChoose: Choose; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  // Closing first gives the focus back to the button that opened the dialog.
  const choose = (item: MediaItem) => {
    dialog.current?.close();
    onChoose(item);
  };
  return createPortal(
    <dialog ref={dialog} className="admin-dialog media-dialog" aria-label="Choose an image" onClose={onClose}>
      <MediaBrowser heading={<h2>Choose an image</h2>} onSelect={choose} />
      <div className="admin-dialog-actions">
        <button type="button" className="admin-button" onClick={() => dialog.current?.close()}>
          Cancel
        </button>
      </div>
    </dialog>,
    document.querySelector('.admin-workspace') ?? document.body,
  );
}
