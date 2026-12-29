'use client';

import { useState } from 'react';
import type { Thread } from '@/lib/content';
import { filterContent } from '@/lib/filter-content';
import { formatMoment, openPath, STATES } from '../content/content-kinds';
import { follow } from '../content/content-list';

const STATE_OF = { draft: 'draft', published: 'live', archived: 'archived' } as const;

/** Lists the threads in the order of the Journey page. */
export default function ThreadList({ threads }: { threads: Thread[] }) {
  const [search, setSearch] = useState('');
  const listed = filterContent(threads, search, ({ title, description, category }) => [
    title,
    description,
    category,
  ]).sort(
    (a, b) => Number(b.featured) - Number(a.featured) || a.sort_order - b.sort_order || a.title.localeCompare(b.title),
  );
  return (
    <div className="content-list">
      <header>
        <h1>Journey threads</h1>
        <div className="admin-actions">
          <button type="button" className="admin-button" onClick={() => openPath('/threads/categories')}>
            Categories
          </button>
          <button type="button" className="admin-button is-primary" onClick={() => openPath('/threads/new')}>
            New thread
          </button>
        </div>
      </header>
      <div className="content-filters">
        <p className="content-quiet">A thread groups stories on the Journey page.</p>
        <input
          type="search"
          value={search}
          placeholder="Search threads"
          aria-label="Search threads"
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {!listed.length && (
        <p className="content-quiet">
          {threads.length
            ? `Nothing found for “${search.trim()}”.`
            : 'Nothing here yet. Create a thread, then write its first story.'}
        </p>
      )}
      <ul className="content-rows">
        {listed.map(({ id, title, category, status, updated_at: updatedAt }) => (
          <li key={id}>
            <a href={`/threads/${id}`} onClick={(event) => follow(event, `/threads/${id}`)}>
              <strong>{title}</strong>
              <span>{category || 'No category'}</span>
              <span className={`content-item-state is-${STATE_OF[status]}`}>{STATES[STATE_OF[status]]}</span>
              <time dateTime={updatedAt}>{formatMoment(updatedAt)}</time>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
