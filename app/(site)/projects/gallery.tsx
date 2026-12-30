'use client';

import { useState, type KeyboardEvent } from 'react';
import Dialog, { DialogClose } from '@/app/components/dialog';
import Icon from '@/app/components/icons';
import { safeReference } from '@/lib/content';
import type { GalleryImage } from '@/lib/content-document';
import styles from './gallery.module.css';

type Props = { images: GalleryImage[]; caption: string };

/** Small images in rows. Pressing one shows it whole, and the arrow keys lead to the others. */
export default function Gallery({ images: all, caption }: Props) {
  const images = all.filter(({ src }) => safeReference(src));
  const [shown, setShown] = useState<number | null>(null);
  const image = shown === null ? null : images[shown];
  if (!images.length) return null;

  const step = (direction: -1 | 1) =>
    setShown((current) => (current === null ? null : (current + direction + images.length) % images.length));
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') step(-1);
    if (event.key === 'ArrowRight') step(1);
  };

  return (
    <figure>
      <ul className={styles.images}>
        {images.map(({ src, alt, caption: words }, index) => (
          <li key={`${src} ${index}`}>
            <button
              type="button"
              aria-label={`Show image ${index + 1} of ${images.length}${alt || words ? `: ${alt || words}` : ''}`}
              onClick={() => setShown(index)}
            >
              <img src={src} alt="" loading="lazy" />
            </button>
          </li>
        ))}
      </ul>
      {caption && <figcaption className={styles.caption}>{caption}</figcaption>}
      <Dialog isOpen={image !== null} onClose={() => setShown(null)} name="Gallery" className={styles.viewer}>
        {image && (
          <div className={styles.view} onKeyDown={onKeyDown}>
            <img src={image.src} alt={image.alt} />
            <div className={styles.bar}>
              <span className={styles.count} aria-live="polite">
                {(shown ?? 0) + 1} of {images.length}
              </span>
              <p aria-live="polite">{image.caption}</p>
              {images.length > 1 && (
                <>
                  <button type="button" aria-label="Previous image" onClick={() => step(-1)}>
                    <Icon name="previous" />
                  </button>
                  <button type="button" aria-label="Next image" onClick={() => step(1)}>
                    <Icon name="next" />
                  </button>
                </>
              )}
              <DialogClose onClose={() => setShown(null)} />
            </div>
          </div>
        )}
      </Dialog>
    </figure>
  );
}
