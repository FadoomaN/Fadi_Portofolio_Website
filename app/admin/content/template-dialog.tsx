'use client';

import { useEffect, useRef, useState } from 'react';
import { TextField } from '../components/field';
import { NAME_MAX } from './template-api';

type Props = { title: string; onSave: (name: string) => void; onClose: () => void };

/** Asks what a new template is called. */
export default function TemplateDialog({ title, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(title.slice(0, NAME_MAX));
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="admin-dialog" aria-label="Save as a template" onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onClose();
          onSave(name.trim());
        }}
      >
        <h2>Save as a template</h2>
        <p>New items can start with this text, these images and these details. This item stays as it is.</p>
        <TextField
          label="Name"
          value={name}
          max={NAME_MAX}
          hint="A template with the same name is replaced."
          onChange={setName}
        />
        <div className="admin-dialog-actions">
          <button type="button" className="admin-button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="submit" className="admin-button is-primary" disabled={!name.trim()}>
            Save template
          </button>
        </div>
      </form>
    </dialog>
  );
}
