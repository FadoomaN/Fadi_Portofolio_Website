'use client';

import { useState } from 'react';
import AdjustDialog from './adjust-dialog';

type Props = {
  src: string;
  /** What the library calls the finished picture. */
  name: string;
  /** Names the picture, where a page has several. */
  label?: string;
  disabled?: boolean;
  /** Stores the finished picture. The dialog stays open until it is done, and shows why it failed. */
  onAdjusted: (file: File) => Promise<void>;
};

/** Opens the one tool to crop, zoom and rotate a picture. The original stays in the library. */
export default function AdjustButton({ src, name, label, disabled, onAdjusted }: Props) {
  const [isOpen, setOpen] = useState(false);
  // An animation would lose everything but its first picture.
  if (/\.gif$/i.test(src)) return null;
  return (
    <>
      <button
        type="button"
        className="admin-button"
        aria-label={label}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        Crop and rotate
      </button>
      {isOpen && (
        <AdjustDialog src={src} name={name || 'Picture'} onAdjusted={onAdjusted} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
