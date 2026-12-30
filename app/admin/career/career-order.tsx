'use client';

import { useState } from 'react';
import { AdminRequestError } from '../admin-request';
import OrderButtons, { moved } from '../components/order-buttons';
import SaveBar from '../components/save-bar';
import { Screen } from '../components/screen';
import { confirmDiscard, useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';
import { orderExperiences, periodOf, type Experience } from './career-api';

type Props = { stored: Experience[]; onSaved: (experiences: Experience[]) => void; onClose: () => void };

const latestFirst = (a: Experience, b: Experience) => b.start_date.localeCompare(a.start_date);

/** Takes an entry out of its place and puts it in another, which moves those between. */
function placed(entries: Experience[], from: number, to: number) {
  const next = [...entries];
  const [entry] = next.splice(from, 1);
  next.splice(to, 0, entry);
  return next;
}

/** Sorts a long list in one go. Nothing is saved until the owner says so. */
export default function CareerOrder({ stored, onSaved, onClose }: Props) {
  const [saved, setSaved] = useState(stored);
  const [entries, setEntries] = useState(stored);
  const action = useAction();
  const dirty = entries.some(({ id }, index) => id !== saved[index].id);
  useUnsavedChanges(dirty);

  const show = (next: Experience[]) => {
    setEntries(next);
    action.clear();
  };
  const save = () =>
    void action.run(async () => {
      try {
        onSaved(await orderExperiences(entries.map(({ id }) => id)));
      } catch (reason) {
        if (!(reason instanceof AdminRequestError) || reason.code !== 'conflict' || !reason.current) throw reason;
        const current = reason.current as Experience[];
        setSaved(current);
        setEntries(current);
        throw new Error('An entry was added or deleted somewhere else. This is the list as it is now.');
      }
    });

  return (
    <Screen
      title="Order of the career entries"
      description="The first entry comes first on the Experience page. Type a number to move an entry far at once."
      actions={
        <>
          <button type="button" className="admin-button" onClick={() => show([...entries].sort(latestFirst))}>
            Sort by start date
          </button>
          <button
            type="button"
            className="admin-button"
            onClick={() => {
              if (confirmDiscard(dirty)) onClose();
            }}
          >
            Back to the entries
          </button>
        </>
      }
    >
      <ol className="admin-stack career-order" inert={action.busy}>
        {entries.map((entry, index) => (
          <li key={entry.id}>
            <div className="admin-stack-row">
              <PlaceField
                key={index}
                name={entry.role}
                place={index + 1}
                count={entries.length}
                onPlace={(place) => show(placed(entries, index, place - 1))}
              />
              <span>
                <strong>{entry.role}</strong> {entry.organization}, {periodOf(entry)}
              </span>
              <OrderButtons
                name={entry.role}
                index={index}
                count={entries.length}
                onMove={(direction) => show(moved(entries, index, direction))}
              />
            </div>
          </li>
        ))}
      </ol>
      <SaveBar action={action} dirty={dirty} label="Save order" onSave={save} onReset={() => show(saved)} />
    </Screen>
  );
}

type PlaceProps = { name: string; place: number; count: number; onPlace: (place: number) => void };

/** Moves the entry when the number is finished, and not at each digit. */
function PlaceField({ name, place, count, onPlace }: PlaceProps) {
  const [typed, setTyped] = useState(String(place));
  const finish = () => {
    const next = Math.min(count, Math.max(1, Math.round(Number(typed)) || place));
    setTyped(String(next));
    if (next !== place) onPlace(next);
  };
  return (
    <input
      type="number"
      min={1}
      max={count}
      aria-label={`Place of ${name}`}
      value={typed}
      onChange={(event) => setTyped(event.target.value)}
      onBlur={finish}
      onKeyDown={(event) => {
        if (event.key === 'Enter') finish();
      }}
    />
  );
}
