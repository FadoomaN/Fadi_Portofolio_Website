'use client';

import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import Icon from '@/app/components/icons';
import Processor from '@/app/components/processor';
import { openSignalMemory } from '@/app/shell/hidden-game';
import { startOverclock } from '@/app/shell/overclock';
import { useQuickPresses } from '@/app/shell/use-quick-presses';
import type { PageTexts } from '@/lib/page-texts';
import CircuitBus from './circuit-bus';
import { INTERESTS } from './interests';
import styles from './interest-board.module.css';

/**
 * What the owner cares about, wired to one processor. It is also a gate with six inputs: once every interest has
 * been pressed, the processor opens the hidden game.
 */
export default function InterestBoard({ texts }: { texts: PageTexts['home'] }) {
  const [selected, setSelected] = useState(INTERESTS[0]);
  const [pressed, setPressed] = useState<string[]>([]);
  // A new number starts the pulse again, also while an earlier one is running.
  const [pulse, setPulse] = useState(0);
  const isHurried = useQuickPresses(5, 2500);
  const isComplete = pressed.length === INTERESTS.length;

  const select = (interest: (typeof INTERESTS)[number]) => {
    setSelected(interest);
    if (!pressed.includes(interest.name)) setPressed([...pressed, interest.name]);
  };

  const pressProcessor = () => {
    setPulse(pulse + 1);
    if (isHurried()) startOverclock();
    if (!isComplete) return;
    setPressed([]);
    openSignalMemory();
  };

  return (
    <section className={`always-dark ${styles.board}`} id="interests" aria-label="Interests">
      <CircuitBus side="left" />
      <CircuitBus side="right" />
      <div className={styles.graph} key={pulse} data-pulsing={pulse > 0 || undefined}>
        <svg className={styles.copper} viewBox="0 0 800 272" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <UnusedCopper />
          <UnusedCopper transform="translate(800 272) rotate(180)" />
          {INTERESTS.map(({ name, wire }, index) => (
            <g
              key={name}
              className={styles.wire}
              data-charged={name === selected.name || undefined}
              style={{ '--phase': `${-1 - index * 0.94}s` } as CSSProperties}
            >
              <path d={wire} />
              <path className={styles.spark} d={wire} pathLength="100" />
            </g>
          ))}
        </svg>
        <button
          className={styles.processor}
          type="button"
          aria-label="Pulse all circuits"
          data-ready={isComplete || undefined}
          onClick={pressProcessor}
        >
          <Processor />
        </button>
        {INTERESTS.map((interest) => (
          <button
            key={interest.name}
            className={styles.interest}
            type="button"
            aria-pressed={interest.name === selected.name}
            data-tried={pressed.includes(interest.name) || undefined}
            style={{ left: `${interest.x}%`, top: `${interest.y}%` }}
            onClick={() => select(interest)}
          >
            <Icon name={interest.icon} />
            <span>{texts[`${interest.name}Name`]}</span>
          </button>
        ))}
      </div>
      <div className={`page-width ${styles.caption}`} aria-live="polite">
        <p key={selected.name}>
          {texts[selected.name]} <Link href={selected.link.href}>{selected.link.label}</Link>
        </p>
      </div>
    </section>
  );
}

/** Tracks and components that lead nowhere, so that the board does not look empty. */
function UnusedCopper({ transform }: { transform?: string }) {
  return (
    <g className={styles.unused} transform={transform}>
      <path d="M383 105V65L365 47V17M390 92V58L378 46V30M400 100V14M417 105V66L438 45H467L484 28H519M407 100V71L443 35H460M199 46H252L277 21H322M117 129h61l17-17h92l16 16h26M135 139h59l21 21h78l30-30M272 182h46l26-26" />
      <path d="M328 55v20m-11 0h22m-18 6h14m-11 6h8M519 62h-21l-10 10h-13" />
      {VIAS.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3" />
      ))}
    </g>
  );
}

const VIAS = [
  [365, 17],
  [378, 30],
  [400, 14],
  [519, 28],
  [460, 35],
  [322, 21],
  [272, 182],
  [117, 129],
  [135, 139],
  [328, 55],
];
