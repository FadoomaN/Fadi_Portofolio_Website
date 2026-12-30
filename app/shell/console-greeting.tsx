'use client';

import { useEffect } from 'react';

const GREETING = `
  ┌─┴─┴─┴─┐
 ─┤       ├─
 ─┤  FAH. ├─   You opened the case. Welcome.
 ─┤       ├─   Three words do something when you type them on the page.
  └─┬─┬─┬─┘    One is what a wire carries.
`;

let hasGreeted = false;

/** For people who look inside. */
export default function ConsoleGreeting() {
  useEffect(() => {
    if (hasGreeted) return;
    hasGreeted = true;
    console.info(GREETING);
  }, []);
  return null;
}
