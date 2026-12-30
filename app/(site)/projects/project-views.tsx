import Link from 'next/link';
import styles from './project-views.module.css';

export type ProjectView = 'updates' | 'about';
type Props = { address: string; shown: ProjectView; entryCount: number };

/** Switches between the thread and what the owner wrote about the project. */
export default function ProjectViews({ address, shown, entryCount }: Props) {
  return (
    <nav className={styles.views} aria-label="Parts of this project">
      <Link href={address} aria-current={shown === 'updates' ? 'true' : undefined} scroll={false}>
        Updates <small>{entryCount}</small>
      </Link>
      <Link href={`${address}?show=about`} aria-current={shown === 'about' ? 'true' : undefined} scroll={false}>
        About the project
      </Link>
    </nav>
  );
}
