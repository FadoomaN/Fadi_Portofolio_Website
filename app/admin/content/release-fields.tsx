'use client';

import { useState, type KeyboardEvent } from 'react';
import { MAX_CHANGE, MAX_CHANGES } from '@/lib/projects';
import { TextField } from '../components/field';
import type { Change, Snapshot } from './content-api';

const CHANGE_TYPES: [type: Change['type'], name: string][] = [
  ['added', 'Added'],
  ['changed', 'Changed'],
  ['fixed', 'Fixed'],
  ['removed', 'Removed'],
];

type Props = {
  fields: Snapshot['fields'];
  problemOf: (field: string) => string;
  onVersion: (version: string) => void;
  onChanges: (changes: Change[]) => void;
};

/** What a release says before its text: the version, and what is different since the last one. */
export default function ReleaseFields({ fields, problemOf, onVersion, onChanges }: Props) {
  const stored = (fields.changes ?? []) as Change[];
  const changes: Change[] = stored.length ? stored : [{ type: 'added', text: '' }];
  // Only a line that the owner asked for takes the cursor.
  const [addedLine, setAddedLine] = useState(-1);
  const problem = problemOf('changes');

  const update = (index: number, change: Partial<Change>) =>
    onChanges(changes.map((line, position) => (position === index ? { ...line, ...change } : line)));
  const add = () => {
    if (changes.length >= MAX_CHANGES) return;
    setAddedLine(changes.length);
    onChanges([...changes, { type: changes.at(-1)!.type, text: '' }]);
  };
  const remove = (index: number) => {
    setAddedLine(-1);
    onChanges(changes.filter((_, position) => position !== index));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    add();
  };

  return (
    <div className="release-fields" role="group" aria-label="Release">
      <TextField
        label="Version"
        value={String(fields.version ?? '')}
        max={80}
        hint="Such as 1.4.0."
        problem={problemOf('version')}
        onChange={onVersion}
      />
      <div className="release-changes" role="group" aria-label="What changed">
        <span>What changed</span>
        {changes.map(({ type, text }, index) => (
          <div key={index} className="release-change">
            <select
              aria-label={`Kind of change ${index + 1}`}
              value={type}
              onChange={(event) => update(index, { type: event.target.value as Change['type'] })}
            >
              {CHANGE_TYPES.map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
            <input
              aria-label={`Change ${index + 1}`}
              autoFocus={index === addedLine}
              maxLength={MAX_CHANGE}
              value={text}
              onChange={(event) => update(index, { text: event.target.value })}
              onKeyDown={onKeyDown}
            />
            <button
              type="button"
              className="admin-button is-square"
              aria-label={`Remove change ${index + 1}`}
              disabled={!stored.length}
              onClick={() => remove(index)}
            >
              ×
            </button>
          </div>
        ))}
        <button type="button" className="admin-button" disabled={changes.length >= MAX_CHANGES} onClick={add}>
          Add a change
        </button>
        <small>{problem || 'One line each. Press Enter for the next line.'}</small>
      </div>
    </div>
  );
}
