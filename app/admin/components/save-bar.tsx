import type { ReactNode } from 'react';
import type { Action } from '../use-action';

type Props = {
  action: Action;
  dirty: boolean;
  label: string;
  onReset?: () => void;
  /** The id of the form to submit, when the bar is outside it. */
  form?: string;
  /** Saves without a form. */
  onSave?: () => void;
  children?: ReactNode;
};

/** The one place where an editor says what is saved, what is not, and why. */
export default function SaveBar({
  action: { busy, error, notice },
  dirty,
  label,
  onReset,
  form,
  onSave,
  children,
}: Props) {
  return (
    <div className="admin-save-bar">
      <div className="admin-save-state">
        <p className="admin-save-error" role="alert">
          {error}
        </p>
        <p className="admin-save-notice" role="status">
          {notice}
        </p>
        {!notice && <small>{busy ? 'Working…' : dirty ? 'Unsaved changes' : 'No unsaved changes'}</small>}
      </div>
      {children}
      {onReset && (
        <button type="button" className="admin-button" onClick={onReset} disabled={!dirty || busy}>
          Reset
        </button>
      )}
      <button
        type={onSave ? 'button' : 'submit'}
        form={form}
        onClick={onSave}
        className="admin-button is-primary"
        disabled={!dirty || busy}
      >
        {busy ? 'Saving…' : label}
      </button>
    </div>
  );
}
