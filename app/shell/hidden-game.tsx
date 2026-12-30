'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

// Few visitors find it, so nobody else has to download it.
const SignalMemory = dynamic(() => import('./signal-memory'), { ssr: false });

const TYPED_WORD = 'signal';
const OPEN = 'open-signal-memory';

/** The circuit board on the home page opens the game this way, once all its inputs are on. */
export const openSignalMemory = () => window.dispatchEvent(new Event(OPEN));

/** Waits, on every page, for someone who types "signal". */
export default function HiddenGame() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    let typed = '';
    const open = () => setIsOpen(true);
    const listen = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat || event.key.length !== 1) return;
      if (isWriting(event.target)) return;
      typed = (typed + event.key.toLowerCase()).slice(-TYPED_WORD.length);
      if (typed === TYPED_WORD) open();
    };
    window.addEventListener(OPEN, open);
    document.addEventListener('keydown', listen);
    return () => {
      window.removeEventListener(OPEN, open);
      document.removeEventListener('keydown', listen);
    };
  }, []);

  return isOpen ? <SignalMemory onClose={() => setIsOpen(false)} /> : null;
}

const isWriting = (target: EventTarget | null) =>
  target instanceof Element && Boolean(target.closest('input, textarea, select, dialog, [contenteditable]'));
