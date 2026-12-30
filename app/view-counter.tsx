'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/** Tells the server which page was opened. It sends the address of the page and nothing about the visitor. */
export default function ViewCounter() {
  const path = usePathname();
  useEffect(() => {
    navigator.sendBeacon('/api/views', JSON.stringify({ path }));
  }, [path]);
  return null;
}
