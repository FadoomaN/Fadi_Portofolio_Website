'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import { errorMessage } from '../admin-request';
import { MenuItem, ToolbarMenu } from '../rich-text-toolbar';
import { listItems, type ContentKind, type ListedItem } from './content-api';
import { confirmDiscard } from '../unsaved-changes';
import { formatMoment, itemPath, KIND_NAMES, KINDS, openNew, openPath, STATES } from './content-kinds';

export type ListView = 'all' | ContentKind | 'trash';

const VIEWS: Array<{ view: ListView; name: string }> = [
  { view: 'all', name: 'All' },
  ...KIND_NAMES.map((kind) => ({ view: kind, name: KINDS[kind].plural })),
  { view: 'trash', name: 'Trash' },
];
const pathOf = (view: ListView) => (view === 'all' ? '/content' : `/content/${view}`);

/** Follows a link inside the workspace. New tabs and copied addresses keep working. */
export const follow = (event: MouseEvent, path: string) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (confirmDiscard()) openPath(path);
};

export default function ContentList({ view }: { view: ListView }) {
  const [loaded, setLoaded] = useState<{ isTrash: boolean; items: ListedItem[] } | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const isTrash = view === 'trash';

  useEffect(() => {
    const request = new AbortController();
    listItems(isTrash ? 'state=trashed' : '', request.signal).then(
      ({ items }) => {
        setError('');
        setLoaded({ isTrash, items });
      },
      (reason) => {
        if (!request.signal.aborted) setError(errorMessage(reason));
      },
    );
    return () => request.abort();
  }, [isTrash, attempt]);

  const query = search.trim().toLowerCase();
  const listed =
    loaded?.isTrash === isTrash
      ? loaded.items.filter(
          ({ kind, title, slug }) =>
            (view === 'all' || isTrash || kind === view) &&
            (!query || title.toLowerCase().includes(query) || slug.includes(query)),
        )
      : null;

  return (
    <div className="content-list">
      <header>
        <h1>Content</h1>
        {view === 'all' || isTrash ? (
          <ToolbarMenu label="New" title="New item" className="is-right">
            {(close) =>
              KIND_NAMES.map((kind) => (
                <MenuItem
                  key={kind}
                  onSelect={() => {
                    close();
                    openNew(kind);
                  }}
                >
                  {KINDS[kind].name}
                </MenuItem>
              ))
            }
          </ToolbarMenu>
        ) : (
          <button type="button" className="admin-button is-primary" onClick={() => openNew(view)}>
            New {KINDS[view].name.toLowerCase()}
          </button>
        )}
      </header>
      <div className="content-filters">
        <nav aria-label="Kind of content">
          {VIEWS.map((entry) => (
            <a
              key={entry.view}
              href={pathOf(entry.view)}
              aria-current={entry.view === view ? 'page' : undefined}
              onClick={(event) => follow(event, pathOf(entry.view))}
            >
              {entry.name}
            </a>
          ))}
        </nav>
        <input
          type="search"
          value={search}
          placeholder="Search titles"
          aria-label="Search titles"
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {error && (
        <div className="content-message is-problem" role="alert">
          <p>{error}</p>
          <button type="button" className="admin-button" onClick={() => setAttempt(attempt + 1)}>
            Try again
          </button>
        </div>
      )}
      {!listed && !error && (
        <p className="content-quiet" role="status">
          Loading…
        </p>
      )}
      {listed && !listed.length && (
        <p className="content-quiet">
          {query
            ? `Nothing with “${search.trim()}” in the title.`
            : isTrash
              ? 'The trash is empty.'
              : 'Nothing here yet.'}
        </p>
      )}
      {isTrash && listed && listed.length > 0 && (
        <p className="content-quiet">Items are deleted for good 30 days after they were moved here.</p>
      )}
      {listed && listed.length > 0 && <ItemRows items={listed} />}
    </div>
  );
}

export function ItemRows({ items }: { items: ListedItem[] }) {
  return (
    <ul className="content-rows">
      {items.map(({ kind, id, title, state, editedAt, schedule }) => (
        <li key={`${kind}-${id}`}>
          <a href={itemPath(kind, id)} onClick={(event) => follow(event, itemPath(kind, id))}>
            <strong>{title || 'Untitled'}</strong>
            <span>{KINDS[kind].name}</span>
            <span className={`content-item-state is-${state}`}>
              {!schedule
                ? STATES[state]
                : schedule.error
                  ? 'Not published, see why'
                  : `Public on ${formatMoment(schedule.publishAt)}`}
            </span>
            <time dateTime={editedAt}>{formatMoment(editedAt)}</time>
          </a>
        </li>
      ))}
    </ul>
  );
}
