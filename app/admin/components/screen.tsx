import type { ReactNode } from 'react';

type ScreenProps = { title: string; description?: string; actions?: ReactNode; children: ReactNode };

/** The frame of every admin page: what it is, what it is for, and its main action. */
export function Screen({ title, description, actions, children }: ScreenProps) {
  return (
    <div className="admin-screen">
      <header className="admin-screen-header">
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className="admin-actions">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

type SectionProps = { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode };

/** A titled part of a page, with its explanation beside the fields. */
export function Section({ title, description, actions, children }: SectionProps) {
  return (
    <section className="admin-section" aria-label={title}>
      <div className="admin-section-intro">
        <h2>{title}</h2>
        {description && <p>{description}</p>}
        {actions && <div className="admin-actions">{actions}</div>}
      </div>
      <div className="admin-section-body">{children}</div>
    </section>
  );
}

type SplitProps = { listLabel: string; list: ReactNode; children: ReactNode };

/** A list with the chosen entry beside it. */
export function Split({ listLabel, list, children }: SplitProps) {
  return (
    <div className="admin-split">
      <nav className="admin-split-list" aria-label={listLabel}>
        {list}
      </nav>
      <div className="admin-split-detail">{children}</div>
    </div>
  );
}

type EntryProps = {
  title: string;
  detail: string;
  note?: string;
  isCurrent: boolean;
  isNew?: boolean;
  onOpen: () => void;
};

export function SplitEntry({ title, detail, note, isCurrent, isNew, onOpen }: EntryProps) {
  return (
    <button
      type="button"
      className={`admin-entry${isNew ? ' is-new' : ''}`}
      aria-current={isCurrent || undefined}
      onClick={onOpen}
    >
      <strong>{title || 'Untitled'}</strong>
      <span>{detail}</span>
      {note && <small>{note}</small>}
    </button>
  );
}
