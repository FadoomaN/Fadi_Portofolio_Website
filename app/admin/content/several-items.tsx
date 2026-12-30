'use client';

import { useState } from 'react';
import { errorMessage } from '../admin-request';
import { itemApi, type ItemApi, type ListedItem } from './content-api';

type Change = {
  name: string;
  /** Said about each item that was changed. */
  done: string;
  fits: (item: ListedItem) => boolean;
  run: (api: ItemApi, version: number) => Promise<unknown>;
};

const isPublic = ({ state }: ListedItem) => state === 'live' || state === 'changed';
/** A scheduled item stays as it is until its time, or until the owner cancels that. */
const isWaiting = ({ schedule }: ListedItem) => Boolean(schedule && !schedule.error);

const CHANGES: Change[] = [
  {
    name: 'Publish',
    done: 'published',
    fits: (item) => item.state !== 'live' && item.state !== 'trashed' && !isWaiting(item),
    run: (api, version) => api.publish(version, false),
  },
  {
    name: 'Archive',
    done: 'archived',
    fits: (item) => isPublic(item) && !isWaiting(item),
    run: (api, version) => api.unpublish(version),
  },
  {
    name: 'Move to the trash',
    done: 'moved to the trash',
    fits: (item) => item.state !== 'trashed' && !isWaiting(item),
    run: (api, version) => api.trash(version),
  },
  {
    name: 'Take out of the trash',
    done: 'taken out of the trash',
    fits: ({ state }) => state === 'trashed',
    run: (api, version) => api.recover(version),
  },
];

type Outcome = { changed: number; done: string; refused: { id: string; title: string; reason: string }[] };

type Props = {
  isTrash: boolean;
  /** Everything in the list, and what the owner chose from it. */
  items: ListedItem[];
  chosen: ListedItem[];
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onChoose: (ids: string[]) => void;
  /** Loads the list again. */
  onChanged: () => void;
};

/** Changes the chosen items one after the other, and says which could not be changed and why. */
export default function SeveralItems({ isTrash, items, chosen, busy, onBusy, onChoose, onChanged }: Props) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const isAll = items.length > 0 && chosen.length === items.length;

  const apply = async ({ done, fits, run }: Change) => {
    onBusy(true);
    setOutcome(null);
    const refused: Outcome['refused'] = [];
    const fitting = chosen.filter(fits);
    for (const { kind, id, title } of fitting) {
      const api = itemApi(kind, id);
      try {
        await run(api, (await api.load()).version);
      } catch (reason) {
        refused.push({ id, title: title || 'Untitled', reason: errorMessage(reason) });
      }
    }
    setOutcome({ changed: fitting.length - refused.length, done, refused });
    // What was refused stays chosen, so that it is easy to find.
    onChoose(refused.map(({ id }) => id));
    onChanged();
    onBusy(false);
  };

  return (
    <div className="content-several" role="group" aria-label="Several items">
      <button
        type="button"
        className="admin-button"
        disabled={busy || !items.length}
        onClick={() => onChoose(isAll ? [] : items.map(({ id }) => id))}
      >
        {isAll ? 'Choose none' : 'Choose all'}
      </button>
      {CHANGES.filter(({ name }) => (name === 'Take out of the trash') === isTrash).map((change) => {
        const count = chosen.filter(change.fits).length;
        return (
          <button
            key={change.name}
            type="button"
            className="admin-button"
            disabled={busy || !count}
            onClick={() => void apply(change)}
          >
            {change.name}
            {count > 0 && ` (${count})`}
          </button>
        );
      })}
      <p role="status">
        {busy && 'Working…'}
        {outcome && `${outcome.changed} ${outcome.done}.`}
      </p>
      {outcome && outcome.refused.length > 0 && (
        <ul className="admin-save-error" role="alert">
          {outcome.refused.map(({ id, title, reason }) => (
            <li key={id}>
              <strong>{title}</strong> stays as it is: {reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
