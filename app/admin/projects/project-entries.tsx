'use client';

import { useState } from 'react';
import Tabs from '../components/tabs';
import type { ListedItem, LogKind } from '../content/content-api';
import { formatDay, formatMoment, itemPath, STATES } from '../content/content-kinds';
import { follow } from '../content/item-rows';
import { isPublic } from './project-state';

const VIEWS = [
  ['all', 'All'],
  ['log', 'Logs'],
  ['release', 'Releases'],
] as const;
const SHOWN = 30;

type Props = { entries: ListedItem[]; isProjectPublic: boolean };

/** Everything written about a project: first what visitors don't see yet, then what they do. */
export default function ProjectEntries({ entries, isProjectPublic }: Props) {
  const [view, setView] = useState<'all' | LogKind>('all');
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const listed = entries.filter(
    ({ logKind = 'log', title, version }) =>
      (view === 'all' || logKind === view) && (!query || `${title} ${version ?? ''}`.toLowerCase().includes(query)),
  );

  return (
    <section className="project-entries" aria-label="Logs and releases">
      <h2>Logs and releases</h2>
      <div className="content-filters">
        <Tabs label="Which entries" tabs={VIEWS} chosen={view} onChoose={setView} />
        <input
          type="search"
          value={search}
          placeholder="Search titles and versions"
          aria-label="Search titles and versions"
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {!isProjectPublic && entries.length > 0 && (
        <p className="content-quiet">Visitors see these when the project itself is public.</p>
      )}
      {!listed.length && (
        <p className="content-quiet">
          {entries.length ? 'Nothing found.' : 'Nothing yet. Start with “New log” above, for example why you began.'}
        </p>
      )}
      <EntryGroup title="Not public yet" entries={listed.filter((entry) => !isPublic(entry))} />
      <EntryGroup title="Public" entries={listed.filter(isPublic)} />
    </section>
  );
}

function EntryGroup({ title, entries }: { title: string; entries: ListedItem[] }) {
  const [shown, setShown] = useState(SHOWN);
  if (!entries.length) return null;
  return (
    <>
      <h3>
        {title} <small>{entries.length}</small>
      </h3>
      <ul className="content-rows">
        {entries.slice(0, shown).map((entry) => (
          <EntryRow key={entry.id} entry={entry} />
        ))}
      </ul>
      {entries.length > shown && (
        <button type="button" className="admin-button" onClick={() => setShown(shown + SHOWN)}>
          Show older
        </button>
      )}
    </>
  );
}

/** Most releases are titled with their version, which needs no repeating. */
const releaseName = (title: string, version?: string | null) =>
  !version || title.includes(version) ? 'Release' : `Release ${version}`;

function EntryRow({ entry: { id, title, logKind, version, entryDate, state, schedule } }: { entry: ListedItem }) {
  const isRelease = logKind === 'release';
  return (
    <li>
      <a href={itemPath('devlog', id)} onClick={(event) => follow(event, itemPath('devlog', id))}>
        <strong>{title || 'Untitled'}</strong>
        <span className={isRelease ? 'project-release' : undefined}>
          {isRelease ? releaseName(title, version) : 'Log'}
        </span>
        <span className={`content-item-state is-${state}`}>
          {!schedule
            ? STATES[state]
            : schedule.error
              ? 'Not published, see why'
              : `Public on ${formatMoment(schedule.publishAt)}`}
        </span>
        <time dateTime={entryDate ?? undefined}>{entryDate && formatDay(entryDate)}</time>
      </a>
    </li>
  );
}
