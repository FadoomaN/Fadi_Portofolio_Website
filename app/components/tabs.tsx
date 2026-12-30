'use client';

import { useRef, type KeyboardEvent } from 'react';
import styles from './tabs.module.css';

type Tab = { id: string; label: string };
type Props = { name: string; tabs: Tab[]; selectedId: string; onSelect: (id: string) => void };

export const tabId = (id: string) => `${id}-tab`;

/** A row of tabs. The part it opens needs `role="tabpanel"`, the same id, and `aria-labelledby={tabId(id)}`. */
export default function Tabs({ name, tabs, selectedId, onSelect }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const selected = tabs.findIndex(({ id }) => id === selectedId);

  const moveWithKeys = (event: KeyboardEvent) => {
    const next = indexForKey(event.key, selected, tabs.length);
    if (next === null) return;
    event.preventDefault();
    onSelect(tabs[next].id);
    list.current?.querySelectorAll('button')[next].focus();
  };

  return (
    <div className={styles.tabs} role="tablist" aria-label={name} ref={list} onKeyDown={moveWithKeys}>
      {tabs.map(({ id, label }) => (
        <button
          key={id}
          id={tabId(id)}
          type="button"
          role="tab"
          aria-selected={id === selectedId}
          aria-controls={id}
          tabIndex={id === selectedId ? 0 : -1}
          onClick={() => onSelect(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Which item of a list an arrow key, Home or End leads to. Null for every other key. */
export function indexForKey(key: string, current: number, count: number): number | null {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowRight' || key === 'ArrowDown') return (current + 1) % count;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (current + count - 1) % count;
  return null;
}
