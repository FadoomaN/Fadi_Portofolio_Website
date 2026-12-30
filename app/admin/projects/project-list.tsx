'use client';

import type { ListedItem } from '../content/content-api';
import { formatMoment, openNew, projectPath, STAGES, STATES } from '../content/content-kinds';
import { follow } from '../content/item-rows';
import { Loading, useLoaded } from '../use-loaded';

export default function ProjectList() {
  const { result, error, retry } = useLoaded<{ items: ListedItem[] }>('/api/admin/items?kind=project');
  return (
    <div className="content-list">
      <header>
        <div>
          <h1>Projects</h1>
          <p className="content-quiet">
            Open a project to write its logs, publish a release or change where it stands.
          </p>
        </div>
        <button type="button" className="admin-button is-primary" onClick={() => openNew('project')}>
          New project
        </button>
      </header>
      {!result && <Loading error={error} retry={retry} />}
      {result?.items.length === 0 && <p className="content-quiet">No projects yet.</p>}
      <ul className="content-rows">
        {result?.items.map(({ id, title, stage, version, state, editedAt }) => (
          <li key={id}>
            <a href={projectPath(id)} onClick={(event) => follow(event, projectPath(id))}>
              <strong>{title || 'Untitled'}</strong>
              <span>{version || ''}</span>
              <span className={`content-item-state is-${state}`}>
                {STATES[state]}
                {stage && `, ${STAGES[stage].toLowerCase()}`}
              </span>
              <time dateTime={editedAt}>{formatMoment(editedAt)}</time>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
