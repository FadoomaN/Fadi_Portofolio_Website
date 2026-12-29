import type { Action } from '../use-action';

/** Says how the last action of a section ended. */
export default function Outcome({ action: { error, notice } }: { action: Action }) {
  return (
    <div className="is-wide">
      <p className="admin-save-error" role="alert">
        {error}
      </p>
      <p className="admin-save-notice" role="status">
        {notice}
      </p>
    </div>
  );
}
