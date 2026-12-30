'use client';

import { useEffect, useState } from 'react';
import { useTypedWord } from './use-typed-word';
import styles from './overclock.module.css';

const START = 'start-overclock';
const SPEED = 5;
const LASTS_MS = 8000;

export const startOverclock = () => window.dispatchEvent(new Event(START));

/** Animations that repeat are the currents and pulses of the drawings. The others belong to scrolling and pressing. */
function setSpeedOfCurrents(speed: number) {
  for (const animation of document.getAnimations()) {
    const repeats = animation.effect?.getComputedTiming().iterations === Infinity;
    if (repeats) animation.updatePlaybackRate(speed);
  }
}

/** Every current on the page runs faster for a while, for someone who types "overclock" or hurries the processor. */
export default function Overclock() {
  const [isOn, setIsOn] = useState(false);

  useTypedWord('overclock', startOverclock);

  useEffect(() => {
    const start = () => setIsOn(true);
    window.addEventListener(START, start);
    return () => window.removeEventListener(START, start);
  }, []);

  useEffect(() => {
    if (!isOn) return;
    setSpeedOfCurrents(SPEED);
    const end = window.setTimeout(() => setIsOn(false), LASTS_MS);
    return () => {
      window.clearTimeout(end);
      setSpeedOfCurrents(1);
    };
  }, [isOn]);

  if (!isOn) return null;
  return (
    <p className={styles.note} role="status">
      <span>Overclocked</span> {SPEED}× / cooling down soon
    </p>
  );
}
