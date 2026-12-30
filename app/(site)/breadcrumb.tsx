import Link from 'next/link';
import styles from './breadcrumb.module.css';

type Props = { trail: { title: string; path: string }[]; current: string };

/** Shows where in the site a page is, with links back. */
export default function Breadcrumb({ trail, current }: Props) {
  return (
    <nav className={styles.breadcrumb} aria-label="Where you are">
      <ol>
        {trail.map(({ title, path }) => (
          <li key={path}>
            <Link href={path}>{title}</Link>
          </li>
        ))}
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  );
}
