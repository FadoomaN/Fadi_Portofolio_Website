import Link from 'next/link';
import styles from './neighbour-links.module.css';

type Neighbour = { direction: string; title: string; path: string };
type Props = { label: string; neighbours: Neighbour[]; all: { direction?: string; title: string; path: string } };

/** Where to read on: the entries around this one, and the whole thread. */
export default function NeighbourLinks({ label, neighbours, all }: Props) {
  return (
    <nav className={styles.neighbours} aria-label={label}>
      {neighbours.map(({ direction, title, path }) => (
        <Link href={path} key={path}>
          <small>{direction}</small>
          {title}
        </Link>
      ))}
      <Link href={all.path}>
        <small>{all.direction ?? 'The whole thread'}</small>
        {all.title}
      </Link>
    </nav>
  );
}
