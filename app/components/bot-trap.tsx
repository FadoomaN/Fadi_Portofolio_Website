import styles from './bot-trap.module.css';

/** People never see this field. Programs that fill in everything give themselves away. */
export default function BotTrap() {
  return <input className={styles.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />;
}
