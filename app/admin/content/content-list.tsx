'use client';

import { useEffect, useState } from 'react';
import { errorMessage } from '../admin-request';
import { BLOCK_LIST } from '../blocks/block-api';
import { MenuItem, ToolbarMenu } from '../components/menu';
import { listItems, type ContentKind, type ListedItem } from './content-api';
import { CALENDAR, KIND_NAMES, KINDS, openNew, openPath, TEMPLATE_LIST } from './content-kinds';
import { follow, ItemRows } from './item-rows';
import SeveralItems from './several-items';

export type ListView = 'all' | ContentKind | 'trash';

const VIEWS: Array<{ view: ListView; name: string }> = [
  { view: 'all', name: 'All' },
  ...KIND_NAMES.map((kind) => ({ view: kind, name: KINDS[kind].plural })),
  { view: 'trash', name: 'Trash' },
];
const pathOf = (view: ListView) => (view === 'all' ? '/content' : `/content/${view}`);

export default function ContentList({ view }: { view: ListView }) {
  const [loaded, setLoaded] = useState<{ isTrash: boolean; items: ListedItem[] } | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  // Null while the owner is not choosing several items.
  const [chosen, setChosen] = useState<ReadonlySet<string> | null>(null);
  const [isChanging, setChanging] = useState(false);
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

  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };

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
        <a className="admin-button" href={CALENDAR} onClick={(event) => follow(event, CALENDAR)}>
          Calendar
        </a>
        <a className="admin-button" href={BLOCK_LIST} onClick={(event) => follow(event, BLOCK_LIST)}>
          Blocks
        </a>
        <button
          type="button"
          className="admin-button"
          aria-pressed={Boolean(chosen)}
          onClick={() => setChosen(chosen ? null : new Set())}
        >
          {chosen ? 'Stop choosing' : 'Choose several'}
        </button>
        {view === 'all' || isTrash ? (
          <ToolbarMenu label="New" title="New item" className="is-right">
            {(close) => (
              <>
                {KIND_NAMES.map((kind) => (
                  <MenuItem
                    key={kind}
                    onSelect={() => {
                      close();
                      openNew(kind);
                    }}
                  >
                    {KINDS[kind].name}
                  </MenuItem>
                ))}
                <MenuItem
                  onSelect={() => {
                    close();
                    openPath(TEMPLATE_LIST);
                  }}
                >
                  From a template
                </MenuItem>
              </>
            )}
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
      {chosen && (
        <SeveralItems
          key={String(isTrash)}
          isTrash={isTrash}
          items={listed ?? []}
          chosen={(listed ?? []).filter(({ id }) => chosen.has(id))}
          busy={isChanging}
          onBusy={setChanging}
          onChoose={(ids) => setChosen(new Set(ids))}
          onChanged={() => setAttempt((current) => current + 1)}
        />
      )}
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
      {listed && listed.length > 0 && (
        <ItemRows items={listed} chosen={chosen ?? undefined} isFixed={isChanging} onToggle={toggle} />
      )}
    </div>
  );
}
