import { STORED } from './theme';

/**
 * Runs before the page is drawn, so that nobody sees the wrong theme first. It repeats `storedTheme` and
 * `applyTheme`, because it cannot import them.
 */
export const THEME_SCRIPT = `
(function () {
  var root = document.documentElement;
  var mode = null;
  try {
    mode = localStorage.getItem('${STORED}');
  } catch (error) {}
  if (mode !== 'dark' && mode !== 'light' && mode !== 'system') {
    mode = location.hostname.indexOf('admin.') === 0 ? 'system' : 'dark';
  }
  var isDark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = isDark ? 'dark' : 'light';
  root.dataset.themeMode = mode;
})();`;
