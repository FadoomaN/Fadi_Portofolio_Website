'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { AdminRequestError, adminRequest } from '../admin-request';
import { useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';
import { Loading, useLoaded } from '../use-loaded';
import ConflictChoice from './conflict-choice';
import SaveBar from './save-bar';

type Stored = { updatedAt: string };
export type StoredFields<Value> = {
  value: Value;
  change: (changes: Partial<Value>) => void;
  problemOf: (field: string) => string;
};
type Props<Value> = {
  /** An admin route that answers GET with the value, and PUT with the saved value. */
  path: string;
  label: string;
  children: (fields: StoredFields<Value>) => ReactNode;
};

/** Loads one value of the website, lets the owner change it, and saves all of it at once. */
export default function StoredForm<Value extends Stored>({ path, ...props }: Props<Value>) {
  const { result, error, retry } = useLoaded<Value>(path);
  return result ? (
    <LoadedForm key={path} path={path} loaded={result} {...props} />
  ) : (
    <Loading error={error} retry={retry} />
  );
}

/** The same form, for a page that has loaded the value together with other things. */
export function LoadedForm<Value extends Stored>({ path, label, loaded, children }: Props<Value> & { loaded: Value }) {
  const [saved, setSaved] = useState(loaded);
  const [value, setValue] = useState(loaded);
  // What is stored now, when it was changed in another tab or on another device.
  const [newer, setNewer] = useState<Value | null>(null);
  const action = useAction();
  const dirty = JSON.stringify(value) !== JSON.stringify(saved);
  useUnsavedChanges(dirty);

  const show = (next: Value) => {
    setSaved(next);
    setValue(next);
    setNewer(null);
  };
  const change = (changes: Partial<Value>) => {
    setValue((current) => ({ ...current, ...changes }));
    action.clear();
  };
  const save = ({ updatedAt }: Stored) =>
    action.run(async () => {
      try {
        show(
          await adminRequest<Value>(path, 'Your changes were not saved.', {
            method: 'PUT',
            body: { ...value, updatedAt },
            expects: 'updatedAt',
          }),
        );
        return 'Saved.';
      } catch (reason) {
        if (!(reason instanceof AdminRequestError) || reason.code !== 'conflict' || !reason.current) throw reason;
        setNewer(reason.current as Value);
      }
    });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!newer) void save(saved);
  };

  return (
    <form onSubmit={submit} inert={action.busy} noValidate>
      {children({ value, change, problemOf: action.problemOf })}
      {newer && <ConflictChoice onKeep={() => void save(newer)} onUseOther={() => show(newer)} />}
      <SaveBar
        action={action}
        dirty={dirty && !newer}
        label={label}
        onReset={() => {
          show(saved);
          action.clear();
        }}
      />
    </form>
  );
}
