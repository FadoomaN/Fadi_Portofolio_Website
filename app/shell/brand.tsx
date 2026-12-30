'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, type MouseEvent } from 'react';
import Monogram from '@/app/components/monogram';
import { ADMIN_ORIGIN } from '@/lib/hosts';
import styles from './site-header.module.css';

const PRESSES = 3;
const WITHIN_MS = 2000;

/**
 * Leads home. Three presses within two seconds lead the owner to the admin, which asks for sign-in like always:
 * this is a shortcut, not a lock. The header stays in place between pages, so the presses are counted across them.
 */
export default function Brand() {
  const pathname = usePathname();
  const presses = useRef<number[]>([]);

  const countPress = (event: MouseEvent) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const now = performance.now();
    presses.current = [...presses.current.filter((time) => now - time < WITHIN_MS), now];
    if (presses.current.length >= PRESSES) {
      event.preventDefault();
      presses.current = [];
      window.location.assign(ADMIN_ORIGIN);
    } else if (pathname === '/') {
      event.preventDefault();
      window.scrollTo({ top: 0 });
    }
  };

  return (
    <Link className={styles.brand} href="/" aria-label="Fadi Al Hazim, home" onClick={countPress}>
      <Monogram />
    </Link>
  );
}
