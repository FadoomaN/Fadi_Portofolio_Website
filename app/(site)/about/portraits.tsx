import type { AboutSection } from './load-about';
import styles from './portraits.module.css';

type Props = { sections: AboutSection[]; selected: AboutSection };

/** The photos lie on top of each other, so that one can fade into the next. */
export default function Portraits({ sections, selected }: Props) {
  return (
    <div className={styles.portraits} data-shape={selected.shape}>
      {sections.map(({ id, photo }, index) => (
        <img
          key={id}
          src={photo.src}
          alt={photo.alt}
          loading={index === 0 ? 'eager' : 'lazy'}
          data-selected={id === selected.id}
          aria-hidden={id !== selected.id}
          style={{ objectPosition: `${photo.focalX}% ${photo.focalY}%` }}
        />
      ))}
    </div>
  );
}
