'use client';

import type { MouseEvent } from 'react';
import { confirmDiscard } from '../unsaved-changes';
import type { ListedItem } from './content-api';
import { formatMoment, itemPath, KINDS, openPath, STATES } from './content-kinds';

/** Follows a link inside the workspace. New tabs and copied addresses keep working. */
export const follow = (event: MouseEvent, path: string) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (confirmDiscard()) openPath(path);
};

type Props = {
  items: ListedItem[];
  /** The ids of the chosen items, while the owner is choosing several. */
  chosen?: ReadonlySet<string>;
  /** The choice stays as it is, while the chosen items are being changed. */
  isFixed?: boolean;
  onToggle?: (id: string) => void;
};

export function ItemRows({ items, chosen, isFixed, onToggle }: Props) {
  return (
    <ul className="content-rows">
      {items.map(({ kind, id, title, state, editedAt, schedule }) => (
        <li key={`${kind}-${id}`} className={chosen && 'is-choosable'}>
          {chosen && (
            <label className="content-choose">
              <input
                type="checkbox"
                aria-label={`Choose ${title || 'Untitled'}`}
                disabled={isFixed}
                checked={chosen.has(id)}
                onChange={() => onToggle?.(id)}
              />
            </label>
          )}
          <a href={itemPath(kind, id)} onClick={(event) => follow(event, itemPath(kind, id))}>
            <strong>{title || 'Untitled'}</strong>
            <span>{KINDS[kind].name}</span>
            <span className={`content-item-state is-${state}`}>
              {!schedule
                ? STATES[state]
                : schedule.error
                  ? 'Not published, see why'
                  : `Public on ${formatMoment(schedule.publishAt)}`}
            </span>
            <time dateTime={editedAt}>{formatMoment(editedAt)}</time>
          </a>
        </li>
      ))}
    </ul>
  );
}
