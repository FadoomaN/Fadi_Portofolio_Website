'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import AccentStop from '@/app/components/accent-stop';
import Dialog from '@/app/components/dialog';
import Icon, { type IconName } from '@/app/components/icons';
import styles from './signal-memory.module.css';

const PADS: IconName[] = ['processor', 'code', 'pulse', 'terminal'];
const BEST = 'fah-best';

type Phase = 'ready' | 'watch' | 'repeat' | 'correct' | 'over';
type Light = { pad: number; isWrong?: boolean } | null;

/** The hidden game: watch the pads light up, and repeat the pattern. Each round adds one. */
export default function SignalMemory({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>('ready');
  const [pattern, setPattern] = useState<number[]>([]);
  const [repeated, setRepeated] = useState(0);
  const [light, setLight] = useState<Light>(null);
  const [best, setBest] = useState(readBest);
  const later = useTimers();

  const flash = (next: Light, duration: number) => {
    setLight(next);
    later(() => setLight(null), duration);
  };

  const playRound = (earlier: number[]) => {
    const next = [...earlier, randomPad()];
    const step = Math.max(435, 690 - next.length * 15);
    setPattern(next);
    setRepeated(0);
    setPhase('watch');
    next.forEach((pad, index) => later(() => flash({ pad }, step * 0.64), 300 + index * step));
    later(() => setPhase('repeat'), 300 + next.length * step);
  };

  const press = (pad: number) => {
    if (phase !== 'repeat') return;
    if (pad !== pattern[repeated]) {
      flash({ pad, isWrong: true }, 440);
      setPhase('over');
      return;
    }
    flash({ pad }, 145);
    setRepeated(repeated + 1);
    if (repeated + 1 < pattern.length) return;
    setPhase('correct');
    if (pattern.length > best) {
      setBest(pattern.length);
      storeBest(pattern.length);
    }
    later(() => playRound(pattern), 700);
  };

  const pressWithNumber = (event: KeyboardEvent) => {
    const pad = Number(event.key) - 1;
    if (!event.repeat && pad in PADS) press(pad);
  };

  const status = {
    ready: 'Ready',
    watch: `Watch · Round ${pattern.length}`,
    repeat: `Your turn · ${repeated} / ${pattern.length}`,
    correct: 'Correct!',
    over: `Score ${pattern.length - 1}`,
  }[phase];

  return (
    <Dialog
      isOpen
      onClose={onClose}
      name="Signal memory"
      className={styles.dialog}
      heading={<span className="label">FAH / After hours</span>}
    >
      <div className={styles.game} onKeyDown={pressWithNumber}>
        <h2>
          <AccentStop text="Signal memory" />
        </h2>
        <p>Watch the pads light up. Repeat the pattern with the buttons or the keys 1 to 4.</p>
        <div className={styles.status}>
          <span role="status">{status}</span>
          <span>Best {best}</span>
        </div>
        <div className={styles.pads}>
          {PADS.map((icon, pad) => (
            <button
              key={icon}
              type="button"
              aria-label={`Pad ${pad + 1}`}
              // Not disabled, because the focus would then leave the dialog's keys between rounds.
              aria-disabled={phase !== 'repeat'}
              data-light={light?.pad === pad ? (light.isWrong ? 'wrong' : 'on') : undefined}
              onClick={() => press(pad)}
            >
              <span aria-hidden="true">{pad + 1}</span>
              <Icon name={icon} />
            </button>
          ))}
        </div>
        <button
          className={`button button-primary ${styles.start}`}
          type="button"
          autoFocus
          aria-disabled={phase !== 'ready' && phase !== 'over'}
          onClick={() => (phase === 'ready' || phase === 'over') && playRound([])}
        >
          {phase === 'ready' ? 'Start game' : 'Play again'}
        </button>
      </div>
    </Dialog>
  );
}

const randomPad = () => Math.floor(Math.random() * PADS.length);

/** Like setTimeout, and nothing goes on after the game is closed. */
function useTimers() {
  const timers = useRef(new Set<number>());

  useEffect(() => {
    const running = timers.current;
    return () => running.forEach((timer) => window.clearTimeout(timer));
  }, []);

  return (action: () => void, delay: number) => {
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      action();
    }, delay);
    timers.current.add(timer);
  };
}

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST)) || 0;
  } catch {
    return 0;
  }
}

function storeBest(rounds: number) {
  try {
    window.localStorage.setItem(BEST, String(rounds));
  } catch {
    // A browser without storage still plays. It only forgets the best score.
  }
}
