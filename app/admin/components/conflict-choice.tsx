type Props = { busy?: boolean; onKeep: () => void; onUseOther: () => void };

/** Asks which version to keep after a save met a newer one. */
export default function ConflictChoice({ busy, onKeep, onUseOther }: Props) {
  return (
    <div className="content-message is-problem" role="alert">
      <p>
        <strong>This was changed somewhere else.</strong> Your changes are still here, and nothing is saved yet. Choose
        which version to keep.
      </p>
      <div className="content-choices">
        <button type="button" className="admin-button is-primary" disabled={busy} onClick={onKeep}>
          Keep this version
        </button>
        <button type="button" className="admin-button" disabled={busy} onClick={onUseOther}>
          Use the other version
        </button>
      </div>
    </div>
  );
}
