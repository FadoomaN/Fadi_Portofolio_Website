import Icon from '@/app/components/icons';
import styles from './career-search.module.css';

type Props = { query: string; onChange: (query: string) => void; found: number; count: number };

/** Leaves only the experiences that match on the board. */
export default function CareerSearch({ query, onChange, found, count }: Props) {
  return (
    <div className={styles.search}>
      <label>
        <Icon name="search" />
        <input
          type="search"
          aria-label="Find an experience"
          placeholder="Role, employer, place or year"
          value={query}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <p role="status">{query && `${found} of ${count}`}</p>
    </div>
  );
}
