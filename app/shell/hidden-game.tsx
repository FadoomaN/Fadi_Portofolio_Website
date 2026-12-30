'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useTypedWord } from './use-typed-word';

// Few visitors find them, so nobody else has to download them.
const GAMES = {
  signal: dynamic(() => import('./signal-memory'), { ssr: false }),
  pairs: dynamic(() => import('./component-pairs'), { ssr: false }),
};
type Game = keyof typeof GAMES;

const OPEN = 'open-hidden-game';

/** Opens a game from any part of the page. */
export const openGame = (game: Game) => window.dispatchEvent(new CustomEvent(OPEN, { detail: game }));

/** Waits, on every page, for someone who types "signal" or "memory". */
export default function HiddenGame() {
  const [game, setGame] = useState<Game | null>(null);

  useTypedWord('signal', () => setGame('signal'));
  useTypedWord('memory', () => setGame('pairs'));

  useEffect(() => {
    const open = (event: Event) => setGame((event as CustomEvent<Game>).detail);
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, []);

  const Chosen = game && GAMES[game];
  return Chosen && <Chosen onClose={() => setGame(null)} />;
}
