'use client';

import { useSyncExternalStore } from 'react';
import { applyTheme, storedTheme, storeTheme, THEMES, type ThemeMode } from '@/app/theme';

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export default function ThemeSwitch() {
  const mode = useSyncExternalStore(subscribe, storedTheme, () => 'system' as const);
  const choose = (next: ThemeMode) => {
    storeTheme(next);
    applyTheme(next);
    listeners.forEach((listener) => listener());
  };
  return (
    <label className="admin-theme">
      Theme
      <select value={mode} onChange={(event) => choose(event.target.value as ThemeMode)}>
        {THEMES.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
