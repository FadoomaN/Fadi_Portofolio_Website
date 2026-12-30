'use client';

import { useState } from 'react';
import { Screen } from '../components/screen';
import { formatMoment, openPath } from '../content/content-kinds';
import { Loading, useLoaded } from '../use-loaded';
import { COLUMNS, ON, sortedBy, type Column, type PageCounts } from './feedback-pages';

/** What visitors think of each page, in numbers. */
export default function FeedbackTable() {
  const { result, error, retry } = useLoaded<{ pages: PageCounts[] }>('/api/admin/feedback');
  return (
    <Screen
      title="Likes and comments by page"
      description="Every project, Journey thread and story that somebody has reacted to."
      actions={
        <button type="button" className="admin-button" onClick={() => openPath('/comments')}>
          Back to comments
        </button>
      }
    >
      {!result && <Loading error={error} retry={retry} />}
      {result?.pages.length === 0 && <p className="content-quiet">Nobody has reacted to a page yet.</p>}
      {result && result.pages.length > 0 && <Table pages={result.pages} />}
    </Screen>
  );
}

function Table({ pages }: { pages: PageCounts[] }) {
  const [column, setColumn] = useState<Column>('latestAt');
  return (
    <table className="feedback-table">
      <thead>
        <tr>
          {COLUMNS.map(([id, name]) => (
            <th key={id} scope="col" aria-sort={id === column ? 'descending' : undefined}>
              <button type="button" onClick={() => setColumn(id)}>
                {name}
                <span aria-hidden="true">{id === column ? ' ↓' : ''}</span>
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sortedBy(pages, column).map((page) => (
          <tr key={`${page.on} ${page.path}`}>
            <th scope="row">
              <a href={`https://fadialhazim.com${page.path}`} target="_blank" rel="noreferrer">
                {page.title || page.path}
              </a>
              <small>
                {ON[page.on]}, latest {formatMoment(page.latestAt)}
              </small>
            </th>
            <td>{page.likes.toLocaleString('en-GB')}</td>
            <td>{page.dislikes.toLocaleString('en-GB')}</td>
            <td>
              {page.comments.toLocaleString('en-GB')}
              {page.waiting > 0 && <small>+ {page.waiting} waiting</small>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
