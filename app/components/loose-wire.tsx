'use client';

import { useState } from 'react';
import { openGame } from '@/app/shell/hidden-game';
import styles from './loose-wire.module.css';

/** The wire that came off on a page that does not exist. Someone who puts it back finds a game. */
export default function LooseWire() {
  const [isConnected, setIsConnected] = useState(false);

  return (
    <div className={styles.repair}>
      <button
        className={styles.wire}
        type="button"
        aria-label="Loose wire"
        aria-pressed={isConnected}
        onClick={() => setIsConnected(!isConnected)}
      >
        <svg viewBox="0 0 320 60" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 30h118" />
          <circle cx="126" cy="30" r="4" />
          <path className={styles.loose} d="M130 30h52" />
          <circle cx="186" cy="30" r="4" />
          <path d="M190 30h76" />
          <circle className={styles.lamp} cx="284" cy="30" r="17" />
          <path d="m272 18 24 24m0-24-24 24" />
        </svg>
      </button>
      <p role="status">
        {isConnected && (
          <>
            Connected. There is still no page here, but there is a game.{' '}
            <button type="button" onClick={() => openGame('pairs')}>
              Play it
            </button>
          </>
        )}
      </p>
    </div>
  );
}
