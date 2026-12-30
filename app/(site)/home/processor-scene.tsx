'use client';

import { useRef, type PointerEvent } from 'react';
import type { Image } from '@/lib/server/image-input';
import LargeProcessor from './large-processor';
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

/** The large processor, which follows a mouse a little, and the picture that the owner chose, if any. */
export default function ProcessorScene({ portrait }: { portrait: Image | null }) {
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
      <div className={`${styles.place} ${portrait ? styles.besidePortrait : ''}`}>
        <div className={styles.board} ref={board}>
          <Processor />
        </div>
      </div>
      {portrait && <Portrait {...portrait} />}
    </div>
  );
}

function Portrait({ src, alt, focalX, focalY }: Image) {
  return <img className={styles.portrait} src={src} alt={alt} style={{ objectPosition: `${focalX}% ${focalY}%` }} />;
}

/** Current runs along the copper in the photo. */
function Processor() {
  return (
    <>
      <LargeProcessor preload sizes="(max-width: 740px) 215vw, 122vw" />
      <svg className={styles.sparks} viewBox="0 0 1100 489" fill="none" preserveAspectRatio="none" aria-hidden="true">
        {SPARKS.map((path) => (
          <path key={path} d={path} pathLength="100" />
        ))}
      </svg>
    </>
  );
}
