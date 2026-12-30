'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { readers } from './newsletter-api';

type Props = {
  subject: string;
  readerCount: number;
  lettersADay: number;
  disabled: boolean;
  onSend: () => void;
};

/** Asks first, because a letter that has left can't be taken back. */
export default function SendButton({ disabled, ...rest }: Props) {
  const [isAsking, setAsking] = useState(false);
  const { readerCount } = rest;
  if (!readerCount) return <span className="content-quiet">Nobody has confirmed an address yet.</span>;
  return (
    <>
      <button type="button" className="admin-button" disabled={disabled} onClick={() => setAsking(true)}>
        Send to {readers(readerCount)}
      </button>
      {isAsking && <SendDialog {...rest} onClose={() => setAsking(false)} />}
    </>
  );
}

type DialogProps = Omit<Props, 'disabled'> & { onClose: () => void };

function SendDialog({ subject, readerCount, lettersADay, onSend, onClose }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const textId = useId();
  const days = Math.ceil(readerCount / lettersADay);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  // Closing first gives the focus back to the page.
  const close = () => dialog.current?.close();
  const confirm = () => {
    close();
    onSend();
  };

  return (
    <dialog
      ref={dialog}
      className="admin-dialog"
      aria-labelledby={headingId}
      aria-describedby={textId}
      onClose={onClose}
    >
      <h2 id={headingId}>Send this letter?</h2>
      <p id={textId}>
        <strong>{subject}</strong> goes to {readers(readerCount)}. This can’t be undone, and the letter can’t be changed
        afterwards.
        {days > 1 && ` At most ${lettersADay} mails leave each day, so it takes about ${days} days.`}
      </p>
      <div className="admin-dialog-actions">
        <button type="button" className="admin-button" onClick={close}>
          Cancel
        </button>
        <button type="button" className="admin-button is-primary" onClick={confirm}>
          Send now
        </button>
      </div>
    </dialog>
  );
}
