'use client';

import type { ReactNode } from 'react';
import { toggleBlueprint } from './blueprint';
import { useQuickPresses } from './use-quick-presses';

/** "Built with care." Three quick presses show how. With a keyboard, the word "blueprint" does the same. */
export default function ClosingLine({ className, children }: { className: string; children: ReactNode }) {
  const isThird = useQuickPresses(3, 1500);
  return (
    <span className={className} onClick={() => isThird() && toggleBlueprint()}>
      {children}
    </span>
  );
}
