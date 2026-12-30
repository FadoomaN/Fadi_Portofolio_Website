'use client';

import Image from 'next/image';
import { useLogo } from '@/app/components/logo';
import Monogram from '@/app/components/monogram';
import styles from './large-processor.module.css';
import processor from './processor.webp';
import blankProcessor from './processor-blank.webp';

type Props = {
  /** How wide the photo is on the screen, for the browser to choose a file. */
  sizes: string;
  preload?: boolean;
};

/**
 * The photo of the processor. It fills its place, which must be 2.25 times as wide as it is high and a CSS container.
 * FAH is part of the photo, so another logo lies on one without it.
 */
export default function LargeProcessor({ sizes, preload }: Props) {
  const hasOwnLogo = useLogo() !== null;
  return (
    <>
      <Image src={hasOwnLogo ? blankProcessor : processor} alt="" fill preload={preload} quality={75} sizes={sizes} />
      {hasOwnLogo && (
        <span className={styles.logo}>
          <Monogram isOnProcessor />
        </span>
      )}
    </>
  );
}
