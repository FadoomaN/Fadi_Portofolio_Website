'use client';

import type { CSSProperties } from 'react';
import { NORMAL_PLACEMENT, type Logo } from '@/lib/logo';
import { useLogo } from './logo';
import styles from './monogram.module.css';

type Props = { isOnProcessor?: boolean };

/** The owner's logo, or the letters FAH. Its place gives the normal size, with --logo-width and --logo-height. */
export default function Monogram({ isOnProcessor = false }: Props) {
  const logo = useLogo();
  if (!logo) return <Letters />;
  return <ChosenLogo {...logo} placement={isOnProcessor ? placeOnProcessor(logo) : placeInHeader(logo)} />;
}

const placementStyle = (size: number, x: number, y: number) =>
  ({ '--logo-size': size / 100, '--logo-x': x / 100, '--logo-y': y / 100 }) as CSSProperties;

function placeInHeader(logo: Logo) {
  const { headerSize } = { ...NORMAL_PLACEMENT, ...logo };
  return placementStyle(headerSize, 0, 0);
}

function placeOnProcessor(logo: Logo) {
  const { processorSize, processorX, processorY } = { ...NORMAL_PLACEMENT, ...logo };
  return placementStyle(processorSize, processorX, processorY);
}

type ChosenLogoProps = Pick<Logo, 'src' | 'followsTheme'> & { placement: CSSProperties };

function ChosenLogo({ src, followsTheme, placement }: ChosenLogoProps) {
  if (followsTheme) {
    // JSON.stringify also escapes quotes in the address.
    const maskImage = `url(${JSON.stringify(src)})`;
    return <span className={styles.shape} style={{ ...placement, maskImage }} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={styles.picture} style={placement} src={src} alt="" />;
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
