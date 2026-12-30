import { useEffect, useState, type RefObject } from 'react';
import type { BoardLayout } from './wires';

/** Marks the parts of the board that the wires connect. */
export const WIRED = { pad: 'pad', processor: 'processor', output: 'output' } as const;

/**
 * Measures the board, and again when it changes size or when its parts are arranged in another way.
 * Null until it has been measured.
 */
export default function useBoardLayout(board: RefObject<HTMLElement | null>, arrangement = '') {
  const [layout, setLayout] = useState<BoardLayout | null>(null);

  useEffect(() => {
    const element = board.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setLayout(measure(element)));
    observer.observe(element);
    for (const part of element.children) observer.observe(part);
    return () => observer.disconnect();
  }, [board, arrangement]);

  return layout;
}

function measure(board: HTMLElement): BoardLayout {
  const frame = board.getBoundingClientRect();
  const boxOf = (part: Element) => {
    const { left, right, top, bottom } = part.getBoundingClientRect();
    return {
      left: left - frame.left,
      right: right - frame.left,
      top: top - frame.top,
      bottom: bottom - frame.top,
      x: (left + right) / 2 - frame.left,
      y: (top + bottom) / 2 - frame.top,
    };
  };
  const find = (name: string) => [...board.querySelectorAll(`[data-wired="${name}"]`)].map(boxOf);
  return {
    width: frame.width,
    height: frame.height,
    processor: find(WIRED.processor)[0],
    pads: find(WIRED.pad),
    output: find(WIRED.output)[0],
  };
}
