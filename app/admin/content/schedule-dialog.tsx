'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckField, FieldFrame } from '../components/field';
import { fromLocalField, toLocalField } from '../local-time';

const HOUR = 3_600_000;

type Props = {
  /** Offers to list the publication as an update. A first publication is listed anyway. */
  isUpdate: boolean;
  onSchedule: (publishAt: string, announce: boolean) => void;
  onClose: () => void;
};

/** Asks when an item is published. */
export default function ScheduleDialog({ isUpdate, onSchedule, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState(() =>
    toLocalField(new Date(Math.ceil((Date.now() + HOUR) / HOUR) * HOUR).toISOString()),
  );
  const [announce, setAnnounce] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const publishAt = fromLocalField(typed);
  return (
    <dialog ref={dialog} className="admin-dialog" aria-label="Publish later" onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!publishAt) return;
          onClose();
          onSchedule(publishAt, announce);
        }}
      >
        <h2>Publish later</h2>
        <p>It becomes public within a minute of this time. Until then it can’t be edited, unless you cancel.</p>
        <FieldFrame label="Date and time" hint="In the time of this device.">
          <input type="datetime-local" value={typed} onChange={(event) => setTyped(event.target.value)} />
        </FieldFrame>
        {isUpdate && <CheckField label="Share as an update" checked={announce} onChange={setAnnounce} />}
        <div className="admin-dialog-actions">
          <button type="button" className="admin-button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="submit" className="admin-button is-primary" disabled={!publishAt}>
            Schedule
          </button>
        </div>
      </form>
    </dialog>
  );
}
