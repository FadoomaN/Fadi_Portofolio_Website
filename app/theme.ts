export type ThemeMode = 'system' | 'dark' | 'light';

export const THEMES: Array<{ value: ThemeMode; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
];

const STORED = 'portfolio-theme';

/** The choice stored in this browser. `app/layout.tsx` reads the same key before the page is drawn. */
export function storedTheme(): ThemeMode {
  const stored = window.localStorage.getItem(STORED);
  return stored === 'dark' || stored === 'light' ? stored : 'system';
}

export const storeTheme = (mode: ThemeMode) => window.localStorage.setItem(STORED, mode);

export function applyTheme(mode: ThemeMode) {
  const isDark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  document.documentElement.dataset.themeMode = mode;
}
