'use client';

import { useState } from 'react';
import { errorMessage } from '../admin-request';
import { itemPath, KINDS } from '../content/content-kinds';
import { follow } from '../content/item-rows';
import type { CopiedItem } from './read-copy';
import { restoreItem } from './restore-item';

export type Places = { present: ReadonlySet<string>; trashed: ReadonlySet<string> };
type Outcome = { isRestored: boolean; text: string };
type Props = { items: CopiedItem[]; places: Places };

const RESTORED: Outcome = { isRestored: true, text: 'Restored as a draft.' };
const UNCHANGED: Outcome = { isRestored: true, text: 'Already the same as in the copy.' };

export default function RestoreList({ items, places }: Props) {
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [isBusy, setBusy] = useState(false);
  // What is in the trash may be there on purpose, so it is only restored on its own.
  const isDeleted = ({ id }: CopiedItem) =>
    !places.present.has(id) && !places.trashed.has(id) && !outcomes[id]?.isRestored;
  const deleted = items.filter(isDeleted);

  /** One after the other, because a dev log needs its project. */
  const restore = async (chosen: CopiedItem[]) => {
    setBusy(true);
    for (const item of chosen) {
      let outcome: Outcome;
      try {
        outcome = (await restoreItem(item)) ? RESTORED : UNCHANGED;
      } catch (reason) {
        outcome = { isRestored: false, text: errorMessage(reason) };
      }
      setOutcomes((current) => ({ ...current, [item.id]: outcome }));
    }
    setBusy(false);
  };
  const placeOf = ({ id }: CopiedItem) => {
    if (places.present.has(id)) return 'Still there';
    return places.trashed.has(id) ? 'In the trash' : 'Deleted';
  };

  const tried = Object.values(outcomes);
  const failed = tried.filter(({ isRestored }) => !isRestored).length;
  const summary = tried.length > 0 && !isBusy && `${tried.length - failed} done, ${failed} not restored.`;

  if (!items.length) return <p className="content-quiet">The copy has no stories, projects, dev logs or news.</p>;
  return (
    <>
      {deleted.length > 0 && (
        <button
          type="button"
          className="admin-button is-primary"
          disabled={isBusy}
          onClick={() => void restore(deleted)}
        >
          {isBusy ? 'Restoring…' : `Restore the ${deleted.length} that ${deleted.length === 1 ? 'is' : 'are'} deleted`}
        </button>
      )}
      <p role="status">{summary}</p>
      <ul className="admin-plain-list">
        {items.map((item) => {
          const { kind, id, isPublic, snapshot } = item;
          const outcome = outcomes[id];
          const title = snapshot.title || 'Untitled';
          return (
            <li key={id}>
              <span>
                {outcome?.isRestored || places.present.has(id) ? (
                  <a href={itemPath(kind, id)} onClick={(event) => follow(event, itemPath(kind, id))}>
                    <strong>{title}</strong>
                  </a>
                ) : (
                  <strong>{title}</strong>
                )}
                , {KINDS[kind].name.toLowerCase()}. {isPublic && 'Was public. '}
                {outcome?.text ?? `${placeOf(item)}.`}
              </span>
              {!outcome?.isRestored && (
                <button
                  type="button"
                  className="admin-button"
                  aria-label={`Restore ${title}`}
                  disabled={isBusy}
                  onClick={() => void restore([item])}
                >
                  Restore
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
