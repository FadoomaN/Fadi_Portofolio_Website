'use client';

import type { Question } from './content-bar';
import type { ItemEditor } from './use-item-editor';

/** What the owner has to know or decide, above the text. */
export default function ContentNotices({ editor }: { editor: ItemEditor }) {
  const { save, action, scheduleError, keepMine, takeOther, saveAgain } = editor;
  return (
    <>
      {save.status === 'conflict' && (
        <div className="content-message is-problem" role="alert">
          <p>
            <strong>This was changed somewhere else.</strong> Your text is still here. Choose which version to continue
            with. The other one is kept in the history.
          </p>
          <div className="content-choices">
            <button
              type="button"
              className="admin-button is-primary"
              disabled={action.busy}
              onClick={() => void keepMine()}
            >
              Continue with this text
            </button>
            <button type="button" className="admin-button" disabled={action.busy} onClick={() => void takeOther()}>
              Use the other version
            </button>
          </div>
        </div>
      )}
      {save.status === 'failed' && (
        <div className="content-message is-problem" role="alert">
          <p>{save.message} Your text is kept on this device.</p>
          <button type="button" className="admin-button" onClick={saveAgain}>
            Save again
          </button>
        </div>
      )}
      {scheduleError && (
        <p className="content-message is-problem" role="alert">
          It was not published at the chosen time. {scheduleError}
        </p>
      )}
      {action.error && (
        <p className="content-message is-problem" role="alert">
          {action.error}
        </p>
      )}
      <p className={action.notice ? 'content-message' : 'content-message is-empty'} role="status">
        {action.notice}
      </p>
    </>
  );
}

const QUESTIONS = {
  trash: { label: 'Move to trash', text: 'You can take it out of the trash again.' },
  discard: { label: 'Discard changes', text: 'The draft is replaced by the version that visitors see.' },
};

type ConfirmationProps = {
  question: Extract<Question, 'trash' | 'discard'>;
  isPublic: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function Confirmation({ question, isPublic, onConfirm, onCancel }: ConfirmationProps) {
  const { label, text } = QUESTIONS[question];
  return (
    <div className="content-message" role="alertdialog" aria-label={label}>
      <p>
        {question === 'trash' && isPublic && 'Visitors will no longer see this page. '}
        {text}
      </p>
      <div className="content-choices">
        <button type="button" autoFocus className="admin-button is-danger" onClick={onConfirm}>
          {label}
        </button>
        <button type="button" className="admin-button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
