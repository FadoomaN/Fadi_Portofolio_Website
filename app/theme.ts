import { isAdminHost } from '@/lib/hosts';

export type ThemeMode = 'system' | 'dark' | 'light';

export const THEMES: Array<{ value: ThemeMode; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
];

/** Where the browser keeps the choice. */
export const STORED = 'portfolio-theme';

/** The choice stored in this browser. Without one, the website is dark and the admin follows the computer. */
export function storedTheme(): ThemeMode {
  const stored = window.localStorage.getItem(STORED);
  if (stored === 'dark' || stored === 'light' || stored === 'system') return stored;
  return isAdminHost(window.location.hostname) ? 'system' : 'dark';
}

export const storeTheme = (mode: ThemeMode) => window.localStorage.setItem(STORED, mode);

export function applyTheme(mode: ThemeMode) {
  const isDark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  document.documentElement.dataset.themeMode = mode;
}

/** What the page looks like without a choice. */
export const showStoredTheme = () => applyTheme(storedTheme());

/** The button in the website's header has two states. The admin also offers "system". */
export function switchTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  storeTheme(next);
}
