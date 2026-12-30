'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Loading, useLoaded } from '../use-loaded';
import { BLOCK_LIST, BLOCKS, type ListedBlock } from './block-api';
import './blocks.css';

type Props = { onChoose: (id: string) => void; onClose: () => void };

/** Stands outside the text that opened it, so that Enter and typing stay in the dialog. */
export default function BlockDialog({ onChoose, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { result, error, retry } = useLoaded<{ blocks: ListedBlock[] }>(BLOCKS);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  // Closing first gives the focus back to the text.
  const choose = (id: string) => {
    dialog.current?.close();
    onChoose(id);
  };
  return createPortal(
    <dialog ref={dialog} className="admin-dialog" aria-label="Choose a block" onClose={onClose}>
      <h2>Choose a block</h2>
      {!result && <Loading error={error} retry={retry} />}
      {result && !result.blocks.length && (
        <p>
          There are no blocks yet.{' '}
          <a href={BLOCK_LIST} target="_blank" rel="noreferrer">
            Make one in a new tab
          </a>
          .
        </p>
      )}
      <ul className="block-choices">
        {result?.blocks.map(({ id, name }) => (
          <li key={id}>
            <button type="button" className="admin-button" onClick={() => choose(id)}>
              {name}
            </button>
          </li>
        ))}
      </ul>
      <div className="admin-dialog-actions">
        <button type="button" className="admin-button" onClick={() => dialog.current?.close()}>
          Cancel
        </button>
      </div>
    </dialog>,
    document.querySelector('.admin-workspace') ?? document.body,
  );
}
