'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect } from 'react';
import styles from './page-change.module.css';

const GIVE_UP_MS = 6000;

let returning = 0;

function stay() {
  window.clearTimeout(returning);
  delete document.documentElement.dataset.leaving;
}

/** Fades the page that the visitor leaves, and lets a line run until the next one is there. */
export function leavePage(address: string) {
  if (new URL(address, window.location.href).pathname === window.location.pathname) return;
  window.clearTimeout(returning);
  document.documentElement.dataset.leaving = '';
  // Without an answer the visitor gets the page back.
  returning = window.setTimeout(stay, GIVE_UP_MS);
}

/** Shows at once that a press on a link was heard. The next page comes in by itself, in `template.tsx`. */
export default function PageChange() {
  const pathname = usePathname();

  // Before the new page is drawn, or it would begin faded.
  useLayoutEffect(stay, [pathname]);

  useEffect(() => {
    const listen = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest('a');
      // Next.js stops the browser from following a link that it opens itself. Every other link is left alone.
      if (link && event.defaultPrevented) leavePage(link.href);
    };
    document.addEventListener('click', listen);
    return () => document.removeEventListener('click', listen);
  }, []);

  return <div className={styles.line} aria-hidden="true" />;
}
