'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { AdminRequestError, adminRequest } from '../admin-request';
import { useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';
import { Loading, useLoaded } from '../use-loaded';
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
  return result ? <Form key={path} path={path} loaded={result} {...props} /> : <Loading error={error} retry={retry} />;
}

function Form<Value extends Stored>({ path, label, loaded, children }: Props<Value> & { loaded: Value }) {
  const [saved, setSaved] = useState(loaded);
  const [value, setValue] = useState(loaded);
  // What is stored now, when it was changed in another tab or on another device.
  const [newer, setNewer] = useState<Value | null>(null);
  const [refused, setRefused] = useState<{ field: string; message: string } | null>(null);
  const action = useAction();
  const dirty = JSON.stringify(value) !== JSON.stringify(saved);
  useUnsavedChanges(dirty);

  const show = (next: Value) => {
    setSaved(next);
    setValue(next);
    setNewer(null);
    setRefused(null);
  };
  const change = (changes: Partial<Value>) => {
    setValue((current) => ({ ...current, ...changes }));
    setRefused(null);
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
        if (reason instanceof AdminRequestError && reason.code === 'conflict' && reason.current) {
          setNewer(reason.current as Value);
          return;
        }
        if (reason instanceof AdminRequestError && reason.field)
          setRefused({ field: reason.field, message: reason.message });
        throw reason;
      }
    });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!newer) void save(saved);
  };

  return (
    <form onSubmit={submit} inert={action.busy} noValidate>
      {children({ value, change, problemOf: (field) => (refused?.field === field ? refused.message : '') })}
      {newer && (
        <div className="content-message is-problem" role="alert">
          <p>
            <strong>This was changed somewhere else.</strong> Your changes are still here, and nothing is saved yet.
            Choose which version to keep.
          </p>
          <div className="content-choices">
            <button type="button" className="admin-button is-primary" onClick={() => void save(newer)}>
              Keep this version
            </button>
            <button type="button" className="admin-button" onClick={() => show(newer)}>
              Use the other version
            </button>
          </div>
        </div>
      )}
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
