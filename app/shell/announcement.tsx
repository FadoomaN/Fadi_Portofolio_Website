import styles from './announcement.module.css';

/** One line above the header, written under Website in the admin. */
export default function Announcement({ text, href }: { text: string; href: string | null }) {
  return (
    <aside className={styles.announcement} aria-label="Announcement">
      {href ? <a href={href}>{text}</a> : <p>{text}</p>}
    </aside>
  );
}
