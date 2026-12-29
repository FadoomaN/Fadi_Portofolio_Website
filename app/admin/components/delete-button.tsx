'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

type Props = {
  /** What is deleted, such as "post". */
  kind: string;
  title: string;
  /** What else disappears, and whether it can be undone. */
  consequence: string;
  /** Asks the owner to type the title first. For items that hold other content. */
  typeTitle?: boolean;
  disabled?: boolean;
  onDelete: () => void;
};

export default function DeleteButton({ kind, disabled, ...rest }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="admin-button is-danger" disabled={disabled} onClick={() => setOpen(true)}>
        Delete {kind}
      </button>
      {open && <DeleteDialog kind={kind} {...rest} onClose={() => setOpen(false)} />}
    </>
  );
}

function DeleteDialog({
  kind,
  title,
  consequence,
  typeTitle = false,
  onDelete,
  onClose,
}: Omit<Props, 'disabled'> & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const textId = useId();
  const [typed, setTyped] = useState('');
  const allowed = !typeTitle || typed.trim() === title.trim();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  // Closing first gives the focus back to the button that opened the dialog.
  const close = () => dialog.current?.close();
  const confirm = () => {
    if (!allowed) return;
    close();
    onDelete();
  };
  // The dialog can sit inside the editor's form, which Enter must not submit.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      confirm();
    }
  };

  return (
    <dialog
      ref={dialog}
      className="admin-dialog"
      aria-labelledby={headingId}
      aria-describedby={textId}
      onClose={onClose}
    >
      <h2 id={headingId}>Delete this {kind}?</h2>
      <p id={textId}>
        <strong>{title || 'Untitled'}</strong> {consequence}
      </p>
      {typeTitle && (
        <label>
          Type the title to confirm
          <input
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={onKeyDown}
          />
        </label>
      )}
      <div className="admin-dialog-actions">
        <button type="button" className="admin-button" onClick={close}>
          Cancel
        </button>
        <button type="button" className="admin-button is-danger" disabled={!allowed} onClick={confirm}>
          Delete permanently
        </button>
      </div>
    </dialog>
  );
}
