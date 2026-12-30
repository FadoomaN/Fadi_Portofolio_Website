'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { AdminRequestError } from '../admin-request';
import ConflictChoice from '../components/conflict-choice';
import DeleteButton from '../components/delete-button';
import { FieldFrame, TextField } from '../components/field';
import SaveBar from '../components/save-bar';
import { useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';
import {
  BODY_MAX,
  deleteLetter,
  progressOf,
  saveLetter,
  sendLetter,
  SUBJECT_MAX,
  testLetter,
  type Letter,
  type LetterText,
} from './newsletter-api';
import SendButton from './send-button';

type Props = {
  stored: Letter;
  /** How many readers have confirmed their address. */
  readerCount: number;
  lettersADay: number;
  canSend: boolean;
  onSaved: (letter: Letter) => void;
  /** Begins a new letter with a text that this one can no longer take. */
  onStartNew: (text: LetterText) => void;
  onDeleted: (letter: Letter) => void;
};

const textOf = ({ subject, body }: LetterText): LetterText => ({ subject, body });

export default function LetterEditor({
  stored,
  readerCount,
  lettersADay,
  canSend,
  onSaved,
  onStartNew,
  onDeleted,
}: Props) {
  // A new letter can begin with a text, which is not saved anywhere yet.
  const [saved, setSaved] = useState(stored.updatedAt ? stored : { ...stored, subject: '', body: '' });
  const [text, setText] = useState(textOf(stored));
  // What is stored now, when it was changed in another tab or on another device.
  const [newer, setNewer] = useState<Letter | null>(null);
  const action = useAction();
  const isDirty = text.subject !== saved.subject || text.body !== saved.body;
  useUnsavedChanges(isDirty);

  const show = (letter: Letter) => {
    setSaved(letter);
    setText(textOf(letter));
    setNewer(null);
    onSaved(letter);
  };
  const edit = (changes: Partial<LetterText>) => {
    setText((current) => ({ ...current, ...changes }));
    action.clear();
  };

  /** Shows what another tab did to the letter. The text that is written here is kept wherever it can be. */
  const meet = (reason: unknown) => {
    if (!(reason instanceof AdminRequestError)) throw reason;
    if (reason.status === 404) {
      setSaved({ ...saved, subject: '', body: '', updatedAt: null });
      throw new Error('This letter was deleted somewhere else. Save again to keep your text.');
    }
    if (reason.code !== 'conflict' || !reason.current) throw reason;
    const current = reason.current as Letter;
    if (current.status !== 'draft') {
      setSaved(current);
      onSaved(current);
      throw new Error('This letter was sent somewhere else, so it can no longer be changed.');
    }
    setNewer(current);
  };

  const save = (updatedAt: string | null) =>
    void action.run(async () => {
      try {
        show(await saveLetter(saved.id, text, updatedAt));
        return 'Saved.';
      } catch (reason) {
        meet(reason);
      }
    });
  const send = () =>
    void action.run(async () => {
      try {
        show(await sendLetter(saved.id, saved.updatedAt));
        return 'The letter is on its way. The first mails leave within five minutes.';
      } catch (reason) {
        meet(reason);
      }
    });
  const test = () =>
    void action.run(async () => {
      await testLetter(saved.id);
      return 'The test is on its way to your address for notifications.';
    });
  const remove = () =>
    void action.run(async () => {
      await deleteLetter(saved.id);
      onDeleted(saved);
    });

  if (saved.status !== 'draft') {
    return (
      <SentLetter letter={saved} notice={action.notice} error={action.error}>
        {isDirty && <UnsentText text={text} onStartNew={() => onStartNew(text)} />}
      </SentLetter>
    );
  }

  const isStored = Boolean(saved.updatedAt);
  return (
    <form
      aria-label={isStored ? saved.subject : 'New letter'}
      className="letter-form"
      inert={action.busy}
      noValidate
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (!newer) save(saved.updatedAt);
      }}
    >
      <TextField
        label="Subject"
        value={text.subject}
        max={SUBJECT_MAX}
        problem={action.problemOf('subject')}
        onChange={(subject) => edit({ subject })}
      />
      <FieldFrame
        label="Letter"
        problem={action.problemOf('body')}
        hint="An empty line starts a new paragraph. An address that begins with https:// becomes a link. Every mail ends with a link to leave the newsletter."
      >
        <textarea
          rows={16}
          maxLength={BODY_MAX}
          value={text.body}
          onChange={(event) => edit({ body: event.target.value })}
        />
      </FieldFrame>
      {isStored && (
        <div className="admin-actions">
          <button type="button" className="admin-button" disabled={isDirty || !canSend} onClick={test}>
            Send me a test
          </button>
          <SendButton
            subject={saved.subject}
            readerCount={readerCount}
            lettersADay={lettersADay}
            disabled={isDirty || !canSend || Boolean(newer)}
            onSend={send}
          />
          {isDirty && <span className="content-quiet">Save before you send.</span>}
        </div>
      )}
      {newer && <ConflictChoice onKeep={() => save(newer.updatedAt)} onUseOther={() => show(newer)} />}
      <SaveBar
        action={action}
        dirty={isDirty && !newer}
        label="Save letter"
        onReset={() => {
          setText(textOf(saved));
          action.clear();
        }}
      >
        {isStored && (
          <DeleteButton
            kind="letter"
            title={saved.subject}
            consequence="is deleted. This can’t be undone."
            onDelete={remove}
          />
        )}
      </SaveBar>
    </form>
  );
}

type SentLetterProps = { letter: Letter; notice: string; error: string; children: ReactNode };

function SentLetter({ letter, notice, error, children }: SentLetterProps) {
  return (
    <article className="admin-message" aria-label={letter.subject}>
      <h2>{letter.subject}</h2>
      <p className="content-quiet">{progressOf(letter)}</p>
      <p className="admin-save-error" role="alert">
        {error}
      </p>
      <p className="admin-save-notice" role="status">
        {notice}
      </p>
      {children}
      <p className="admin-message-text">{letter.body}</p>
    </article>
  );
}

/** What was written here while the letter was sent from another tab. */
function UnsentText({ text, onStartNew }: { text: LetterText; onStartNew: () => void }) {
  return (
    <section className="letter-unsent" aria-label="Your unsaved text">
      <h3>Your text was not sent</h3>
      <p className="content-quiet">{text.subject || 'Without a subject'}</p>
      <p className="admin-message-text">{text.body}</p>
      <button type="button" className="admin-button" onClick={onStartNew}>
        Use it in a new letter
      </button>
    </section>
  );
}
