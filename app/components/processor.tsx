import Monogram from './monogram';
import styles from './processor.module.css';

/** The small processor with FAH on it. Its place decides how wide it is. */
export default function Processor() {
  return (
    <span className={styles.housing}>
      <span className={styles.die}>
        <Monogram isOnProcessor />
        <i />
      </span>
    </span>
  );
}
