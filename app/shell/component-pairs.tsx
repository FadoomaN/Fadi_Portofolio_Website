'use client';

import { useState } from 'react';
import AccentStop from '@/app/components/accent-stop';
import Dialog from '@/app/components/dialog';
import { readBest, storeBest } from './best-score';
import styles from './component-pairs.module.css';

/** The parts on the cards, as they are drawn in a circuit diagram of 48 by 32. */
const PARTS = {
  Resistor: 'M2 16h8l3-7 5 14 5-14 5 14 5-14 3 7h8',
  Capacitor: 'M2 16h18M20 5v22M28 5v22M28 16h18',
  Coil: 'M2 19h7a5 6 0 0 1 10 0a5 6 0 0 1 10 0a5 6 0 0 1 10 0h7',
  Diode: 'M2 16h14M16 6v20l16-10ZM32 6v20M32 16h14',
  Transistor: 'M4 16h14M18 6v20M18 12l14-8M18 20l14 8M32 28l-7-1M32 28l-4-6',
  Battery: 'M2 16h14M16 10v12M22 4v24M28 10v12M34 4v24M34 16h12',
};
const BEST = 'fah-best-pairs';

type Part = keyof typeof PARTS;
type Game = { cards: Part[]; found: Part[]; turned: number[]; tries: number };

function newGame(): Game {
  const names = Object.keys(PARTS) as Part[];
  return { cards: shuffled([...names, ...names]), found: [], turned: [], tries: 0 };
}

/** Two cards that differ stay open until the next one is turned, so nobody has to hurry. */
function turnCard(game: Game, card: number): Game {
  const { cards, found, turned, tries } = game;
  const isOpen = turned.includes(card) || found.includes(cards[card]);
  if (isOpen) return game;
  if (turned.length !== 1) return { ...game, turned: [card] };
  const isPair = cards[turned[0]] === cards[card];
  return {
    cards,
    tries: tries + 1,
    turned: isPair ? [] : [turned[0], card],
    found: isPair ? [...found, cards[card]] : found,
  };
}

/** The hidden memory game: turn two cards at a time and find the parts that belong together. */
export default function ComponentPairs({ onClose }: { onClose: () => void }) {
  const [game, setGame] = useState(newGame);
  const [best, setBest] = useState(() => readBest(BEST));
  const { cards, found, turned, tries } = game;
  const pairs = cards.length / 2;
  const isFinished = found.length === pairs;

  const turn = (card: number) => {
    const next = turnCard(game, card);
    setGame(next);
    const isBest = next.found.length === pairs && (!best || next.tries < best);
    if (!isBest) return;
    setBest(next.tries);
    storeBest(BEST, next.tries);
  };

  return (
    <Dialog
      isOpen
      onClose={onClose}
      name="Component pairs"
      className={styles.dialog}
      heading={<span className="label">FAH / Spare parts</span>}
    >
      <div className={styles.game}>
        <h2>
          <AccentStop text="Component pairs" />
        </h2>
        <p>Turn two cards at a time, and find the parts that belong together.</p>
        <div className={styles.status}>
          <span role="status">
            {isFinished ? `All connected in ${tries} tries!` : `${found.length} of ${pairs} pairs · ${tries} tries`}
          </span>
          {best > 0 && <span>Best {best}</span>}
        </div>
        <div className={styles.cards}>
          {cards.map((part, card) => {
            const isFound = found.includes(part);
            const isOpen = isFound || turned.includes(card);
            return (
              <button
                key={card}
                type="button"
                aria-label={`Card ${card + 1}, ${isOpen ? part : 'face down'}`}
                data-open={isOpen || undefined}
                data-found={isFound || undefined}
                onClick={() => turn(card)}
              >
                {isOpen && (
                  <>
                    <svg viewBox="0 0 48 32" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d={PARTS[part]} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>{part}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
        <button className="button button-primary" type="button" onClick={() => setGame(newGame())}>
          {isFinished ? 'Play again' : 'Shuffle again'}
        </button>
      </div>
    </Dialog>
  );
}

function shuffled<Item>(items: Item[]) {
  const result = [...items];
  for (let last = result.length - 1; last > 0; last -= 1) {
    const other = Math.floor(Math.random() * (last + 1));
    [result[last], result[other]] = [result[other], result[last]];
  }
  return result;
}
