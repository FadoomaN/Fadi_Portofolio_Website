'use client';

import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import Icon from './icons';
import styles from './dialog.module.css';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  /** Read out when the dialog opens. */
  name: string;
  /** What stands in the bar at the top. Without it, the dialog brings its own bar and close button. */
  heading?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** A native dialog, so the browser keeps the focus inside and gives it back afterwards. */
export default function Dialog({ isOpen, onClose, name, heading, className = '', children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current) return;
    if (isOpen && !dialog.current.open) dialog.current.showModal();
    if (!isOpen && dialog.current.open) dialog.current.close();
  }, [isOpen]);

  const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    // The content covers the whole dialog, so only a press on the backdrop reaches the element itself.
    if (event.target === dialog.current) onClose();
  };

  return (
    <dialog
      ref={dialog}
      className={`${styles.dialog} ${className}`.trim()}
      aria-label={name}
      onClose={onClose}
      onClick={closeOnBackdrop}
    >
      {isOpen && (
        <div className={styles.content}>
          {heading && (
            <div className={styles.bar}>
              {heading}
              <DialogClose onClose={onClose} />
            </div>
          )}
          {children}
        </div>
      )}
    </dialog>
  );
}

export function DialogClose({ onClose }: { onClose: () => void }) {
  return (
    <button className={styles.close} type="button" aria-label="Close" onClick={onClose}>
      <Icon name="close" />
    </button>
  );
}
