'use client';

import { useEffect, useState } from 'react';
import { useTypedWord } from './use-typed-word';
import styles from './blueprint.module.css';

const TOGGLE = 'toggle-blueprint';

export const toggleBlueprint = () => window.dispatchEvent(new Event(TOGGLE));

/** Shows how the page is built, as a drawing: for someone who types "blueprint" or presses the last line three times. */
export default function Blueprint() {
  const [isOn, setIsOn] = useState(false);

  useTypedWord('blueprint', toggleBlueprint);

  useEffect(() => {
    const toggle = () => setIsOn((wasOn) => !wasOn);
    window.addEventListener(TOGGLE, toggle);
    return () => window.removeEventListener(TOGGLE, toggle);
  }, []);

  useEffect(() => {
    if (!isOn) return;
    const root = document.documentElement;
    const leaveWithEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOn(false);
    };
    root.dataset.blueprint = '';
    document.addEventListener('keydown', leaveWithEscape);
    return () => {
      delete root.dataset.blueprint;
      document.removeEventListener('keydown', leaveWithEscape);
    };
  }, [isOn]);

  if (!isOn) return null;
  return (
    <p className={styles.note} role="status">
      Drawing 001 / This is how the page is built.
      <button type="button" onClick={() => setIsOn(false)}>
        Back to the page
      </button>
    </p>
  );
}
