'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useTypedWord } from './use-typed-word';

// Few visitors find it, so nobody else has to download it.
const SignalMemory = dynamic(() => import('./signal-memory'), { ssr: false });

const OPEN = 'open-signal-memory';

/** The circuit board on the home page opens the game this way, once all its inputs are on. */
export const openSignalMemory = () => window.dispatchEvent(new Event(OPEN));

/** Waits, on every page, for someone who types "signal". */
export default function HiddenGame() {
  const [isOpen, setIsOpen] = useState(false);

  useTypedWord('signal', () => setIsOpen(true));

  useEffect(() => {
    const open = () => setIsOpen(true);
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, []);

  return isOpen ? <SignalMemory onClose={() => setIsOpen(false)} /> : null;
}
