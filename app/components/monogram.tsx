'use client';

import type { Logo } from '@/lib/logo';
import { useLogo } from './logo';
import styles from './monogram.module.css';

/** The owner's logo, or the letters FAH. Its place gives the size, with --logo-width and --logo-height. */
export default function Monogram() {
  const logo = useLogo();
  return logo ? <ChosenLogo {...logo} /> : <Letters />;
}

function ChosenLogo({ src, followsTheme }: Logo) {
  // JSON.stringify also escapes quotes in the address.
  if (followsTheme) return <span className={styles.shape} style={{ maskImage: `url(${JSON.stringify(src)})` }} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={styles.picture} src={src} alt="" />;
}

/** Slanted like the ones on the processor. */
function Letters() {
  return (
    <svg className={styles.letters} viewBox="0 0 110 34" fill="currentColor" aria-hidden="true">
      <g transform="skewX(-13) translate(8 1.5)">
        <path d="M0 30V0H30V6.8H8.5v5h17v6.8h-17V30Z" />
        <path fillRule="evenodd" d="M21 30 39 0h10.5L61 30h-9.2l-1.9-5.8H34L30.7 30Zm16.4-12H48L44 6.7Z" />
        <path d="M63 0h8.5v11.6h14V0H94v30h-8.5V18.5h-14V30H63Z" />
        <path d="M98 22h7.8v8H98z" fill="var(--accent)" />
      </g>
    </svg>
  );
}
