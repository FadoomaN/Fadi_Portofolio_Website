'use client';

import NextImage from 'next/image';
import { useRef, type PointerEvent } from 'react';
import { useLogo } from '@/app/components/logo';
import Monogram from '@/app/components/monogram';
import type { Image } from '@/lib/server/image-input';
import processor from './processor.webp';
import blankProcessor from './processor-blank.webp';
import styles from './processor-scene.module.css';

/** Copper on the board in the picture, in its own measure of 1100 by 489. */
const SPARKS = [
  'M595 208 495 170 470 121 385 97',
  'M361 459 508 343 573 331 588 312',
  'M1009 293 1043 304 1063 339 1105 356',
  'M710 490 738 437 728 409 753 378',
  'M1048 -6 995 64 960 73 922 103',
  'M612 292 875 387 888 382 1037 192',
];
const DRIFT_X = 16;
const DRIFT_Y = 12;

/** The picture behind the name, which follows a mouse a little. The owner can choose another than the processor. */
export default function ProcessorScene({ chosenImage }: { chosenImage: Image | null }) {
  const board = useRef<HTMLDivElement>(null);

  const follow = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || !board.current) return;
    const x = (event.clientX / window.innerWidth - 0.5) * DRIFT_X;
    const y = (event.clientY / window.innerHeight - 0.5) * DRIFT_Y;
    board.current.style.translate = `${x}px ${y}px`;
  };

  const settle = () => {
    if (board.current) board.current.style.translate = '';
  };

  return (
    <div className={styles.scene} onPointerMove={follow} onPointerLeave={settle}>
      <div className={chosenImage ? styles.chosenPlace : styles.place}>
        <div className={styles.board} ref={board}>
          {chosenImage ? <ChosenImage {...chosenImage} /> : <Processor />}
        </div>
      </div>
    </div>
  );
}

function ChosenImage({ src, alt, focalX, focalY }: Image) {
  return <img className={styles.chosen} src={src} alt={alt} style={{ objectPosition: `${focalX}% ${focalY}%` }} />;
}

/** Current runs along the copper in this picture. FAH is part of the photo, so another logo lies on one without it. */
function Processor() {
  const hasOwnLogo = useLogo() !== null;
  const picture = hasOwnLogo ? blankProcessor : processor;
  return (
    <>
      <NextImage src={picture} alt="" fill preload quality={75} sizes="(max-width: 740px) 215vw, 122vw" />
      {hasOwnLogo && (
        <span className={styles.logo}>
          <Monogram />
        </span>
      )}
      <svg className={styles.sparks} viewBox="0 0 1100 489" fill="none" preserveAspectRatio="none" aria-hidden="true">
        {SPARKS.map((path) => (
          <path key={path} d={path} pathLength="100" />
        ))}
      </svg>
    </>
  );
}
