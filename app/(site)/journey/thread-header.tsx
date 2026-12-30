import PageHeading from '@/app/components/page-heading';
import styles from './thread-header.module.css';

type Props = {
  title: string;
  category: string;
  description: string;
  image: { src: string; focalX: number; focalY: number } | null;
};

/** The top of a journey thread. */
export default function ThreadHeader({ title, category, description, image }: Props) {
  return (
    <header className={image ? `${styles.header} ${styles.withCover}` : styles.header}>
      <div className={styles.text}>
        <PageHeading label={category || 'Thread'} title={title} />
        {description && <p>{description}</p>}
      </div>
      {image && <img src={image.src} alt="" style={{ objectPosition: `${image.focalX}% ${image.focalY}%` }} />}
    </header>
  );
}
