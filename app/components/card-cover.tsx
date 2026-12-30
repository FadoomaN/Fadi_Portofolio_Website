'use client';

import { useCallback, useState } from 'react';
import { showsWhole } from './cover-fit';
import styles from './card-cover.module.css';

export type CoverPicture = { src: string; alt: string; focalX: number; focalY: number };

/** The picture on a card, or the first letter of the title when there is none. */
export default function CardCover({ title, picture }: { title: string; picture: CoverPicture | null }) {
  const [isWhole, setIsWhole] = useState(false);

  const measure = useCallback((image: HTMLImageElement | null) => {
    if (image?.naturalWidth) setIsWhole(showsWhole(image.naturalWidth, image.naturalHeight));
  }, []);

  if (!picture) {
    return (
      <div className={`${styles.cover} ${styles.withoutPicture}`} aria-hidden="true">
        {title.slice(0, 1)}
      </div>
    );
  }
  return (
    <div className={styles.cover}>
      <img
        // The picture can be ready before React is, and then it never reports that it loaded.
        ref={measure}
        onLoad={(event) => measure(event.currentTarget)}
        className={isWhole ? styles.whole : undefined}
        src={picture.src}
        alt={picture.alt}
        loading="lazy"
        style={{ objectPosition: isWhole ? undefined : `${picture.focalX}% ${picture.focalY}%` }}
      />
    </div>
  );
}
