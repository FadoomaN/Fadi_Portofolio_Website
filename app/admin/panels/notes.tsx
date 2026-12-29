'use client';

import { useState, type FormEvent } from 'react';
import { randomUuid } from '@/lib/uuid';
import { AdminRequestError, adminRequest } from '../admin-request';
import ConflictChoice from '../components/conflict-choice';
import DeleteButton from '../components/delete-button';
import { CheckField, FieldFrame } from '../components/field';
import SaveBar from '../components/save-bar';
import { Screen, Split, SplitEntry } from '../components/screen';
import { formatMoment } from '../content/content-kinds';
import { confirmDiscard, useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';
import { Loading, useLoaded } from '../use-loaded';

/** A note without a moment is not stored yet. */
type Note = { id: string; text: string; pinned: boolean; updatedAt: string | null };

const TEXTS = { title: 'Private notes', description: 'Ideas, plans and reminders. Only you can read them.' };
const PATH = '/api/admin/notes';
const NOTE_MAX = 10_000;

const blank = (): Note => ({ id: randomUuid(), text: '', pinned: false, updatedAt: null });
const sorted = (notes: Note[]) =>
  [...notes].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || String(b.updatedAt).localeCompare(String(a.updatedAt)),
  );

export default function NotesPanel() {
  const { result, error, retry } = useLoaded<{ notes: Note[] }>(PATH);
  return result ? (
    <Notes stored={result.notes} />
  ) : (
    <Screen {...TEXTS}>
      <Loading error={error} retry={retry} />
    </Screen>
  );
}

function Notes({ stored }: { stored: Note[] }) {
  const [notes, setNotes] = useState(stored);
  const [saved, setSaved] = useState<Note>(() => stored[0] ?? blank());
  const [form, setForm] = useState(saved);
  const [newer, setNewer] = useState<Note | null>(null);
  const action = useAction();
  const dirty = form.text !== saved.text || form.pinned !== saved.pinned;
  useUnsavedChanges(dirty);

  const show = (note: Note) => {
    setSaved(note);
    setForm(note);
    setNewer(null);
  };
  const open = (note: Note) => {
    if (note.id === saved.id || !confirmDiscard(dirty)) return;
    show(note);
    action.clear();
  };
  const change = (changes: Partial<Note>) => {
    setForm((current) => ({ ...current, ...changes }));
    action.clear();
  };
  const keep = (note: Note) => setNotes((all) => sorted([note, ...all.filter(({ id }) => id !== note.id)]));

  /** The note was deleted in another tab. Its text here can still be stored as another note. */
  const makeNew = () => {
    const note = blank();
    setNotes((all) => all.filter(({ id }) => id !== form.id));
    setSaved(note);
    setForm({ ...note, text: form.text, pinned: form.pinned });
    setNewer(null);
    throw new Error('This note was deleted somewhere else. Save again to keep your text as a new note.');
  };

  const save = (updatedAt: string | null) =>
    void action.run(async () => {
      try {
        const { id, text, pinned } = form;
        const note = await adminRequest<Note>(`${PATH}/${id}`, 'The note was not saved.', {
          method: 'PUT',
          body: { text, pinned, updatedAt },
          expects: 'updatedAt',
        });
        keep(note);
        show(note);
        return 'Saved.';
      } catch (reason) {
        if (reason instanceof AdminRequestError && reason.status === 404) makeNew();
        if (!(reason instanceof AdminRequestError) || reason.code !== 'conflict' || !reason.current) throw reason;
        setNewer(reason.current as Note);
      }
    });
  const remove = () =>
    void action.run(async () => {
      await adminRequest(`${PATH}/${saved.id}`, 'The note was not deleted.', { method: 'DELETE', body: {} });
      const remaining = notes.filter(({ id }) => id !== saved.id);
      setNotes(remaining);
      show(remaining[0] ?? blank());
      return 'Deleted.';
    });
  const firstLine = (text: string) => text.trim().split('\n')[0].slice(0, 80);

  return (
    <Screen
      {...TEXTS}
      actions={
        <button
          type="button"
          className="admin-button is-primary"
          disabled={action.busy}
          onClick={() => {
            if (saved.updatedAt) open(blank());
          }}
        >
          New note
        </button>
      }
    >
      <Split
        listLabel="Notes"
        list={
          notes.length ? (
            notes.map((note) => (
              <SplitEntry
                key={note.id}
                title={firstLine(note.text)}
                detail={`${note.pinned ? 'Pinned, ' : ''}${formatMoment(note.updatedAt!)}`}
                isCurrent={note.id === saved.id}
                onOpen={() => open(note)}
              />
            ))
          ) : (
            <p className="content-quiet">No notes yet.</p>
          )
        }
      >
        <form
          aria-label={saved.updatedAt ? firstLine(saved.text) : 'New note'}
          inert={action.busy}
          noValidate
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            if (!newer) save(saved.updatedAt);
          }}
        >
          <FieldFrame label={saved.updatedAt ? 'Note' : 'New note'}>
            <textarea
              rows={16}
              maxLength={NOTE_MAX}
              value={form.text}
              onChange={(event) => change({ text: event.target.value })}
            />
          </FieldFrame>
          <CheckField label="Keep at the top" checked={form.pinned} onChange={(pinned) => change({ pinned })} />
          {newer && (
            <ConflictChoice
              onKeep={() => save(newer.updatedAt)}
              onUseOther={() => {
                keep(newer);
                show(newer);
              }}
            />
          )}
          <SaveBar
            action={action}
            dirty={dirty && !newer}
            label="Save note"
            onReset={() => {
              show(saved);
              action.clear();
            }}
          >
            {saved.updatedAt && (
              <DeleteButton
                kind="note"
                title={firstLine(saved.text)}
                consequence="is deleted. This can’t be undone."
                onDelete={remove}
              />
            )}
          </SaveBar>
        </form>
      </Split>
    </Screen>
  );
}
