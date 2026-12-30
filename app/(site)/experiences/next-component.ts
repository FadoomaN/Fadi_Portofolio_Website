import { indexForKey } from '@/app/components/tabs';

/** Which component a key leads to. Up and down follow the columns. Null when the key means nothing here. */
export function nextComponent(key: string, current: number, count: number, columns: number): number | null {
  if (columns === 1 || (key !== 'ArrowUp' && key !== 'ArrowDown')) return indexForKey(key, current, count);
  const next = current + (key === 'ArrowDown' ? columns : -columns);
  return next >= 0 && next < count ? next : current;
}

/** How many components stand beside each other right now, which depends on the width of the screen. */
export function shownColumns(board: HTMLElement) {
  const components = [...board.querySelectorAll<HTMLElement>('[role="tab"]')];
  return components.filter(({ offsetTop }) => offsetTop === components[0].offsetTop).length;
}
