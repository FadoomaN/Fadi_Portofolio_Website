import Link from 'next/link';
import styles from './pagination.module.css';

type Props = { address: string; page: number; pages: number };

function pageAddress(address: string, page: number) {
  if (page === 1) return address;
  return `${address}${address.includes('?') ? '&' : '?'}page=${page}`;
}

/** Links to newer and older entries. Leaves nothing behind when everything fits on one page. */
export default function Pagination({ address, page, pages }: Props) {
  if (pages <= 1) return null;
  return (
    <nav className={styles.pagination} aria-label="Pages of entries">
      {page > 1 ? <Link href={pageAddress(address, page - 1)}>Newer</Link> : <span />}
      <p>
        Page {page} of {pages}
      </p>
      {page < pages ? <Link href={pageAddress(address, page + 1)}>Older</Link> : <span />}
    </nav>
  );
}
