type Props = { name: string; index: number; count: number; onMove: (direction: -1 | 1) => void };

export default function OrderButtons({ name, index, count, onMove }: Props) {
  return (
    <>
      <button
        type="button"
        className="admin-button is-square"
        aria-label={`Move ${name} up`}
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >
        ↑
      </button>
      <button
        type="button"
        className="admin-button is-square"
        aria-label={`Move ${name} down`}
        disabled={index === count - 1}
        onClick={() => onMove(1)}
      >
        ↓
      </button>
    </>
  );
}

/** The list with one entry moved a step. */
export function moved<Item>(items: Item[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
