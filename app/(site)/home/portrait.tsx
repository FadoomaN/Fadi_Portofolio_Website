import type { Image } from '@/lib/server/image-input';
import styles from './portrait.module.css';

/** The picture that the owner chose, from the left edge of the window and as high as the processor. */
export default function Portrait({ src, alt, focalX, focalY }: Image) {
  return <img className={styles.portrait} src={src} alt={alt} style={{ objectPosition: `${focalX}% ${focalY}%` }} />;
}
