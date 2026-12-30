'use client';

import { useEffect, useState } from 'react';
import { errorMessage } from '../admin-request';
import type { ItemApi, Revision } from './content-api';
import { formatMoment } from './content-kinds';

type Props = {
  api: ItemApi;
  /** The address of the preview, which can also show an earlier version. */
  previewPath: string;
  busy: boolean;
  onRestore: (revision: Revision) => void;
};

export default function ContentHistory({ api, previewPath, busy, onRestore }: Props) {
  const [revisions, setRevisions] = useState<Revision[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let isOpen = true;
    api.revisions().then(
      (answer) => {
        if (isOpen) setRevisions(answer.revisions);
      },
      (reason) => {
        if (isOpen) setError(errorMessage(reason));
      },
    );
    return () => {
      isOpen = false;
    };
  }, [api]);

  if (error)
    return (
      <p className="admin-save-error" role="alert">
        {error}
      </p>
    );
  if (!revisions) return <p className="content-quiet">Loading…</p>;
  if (!revisions.length) return <p className="content-quiet">Each time you publish, that version is kept here.</p>;
  return (
    <ol className="content-history">
      {revisions.map((revision) => (
        <li key={revision.id}>
          <strong>{formatMoment(revision.createdAt)}</strong>
          <span>
            {revision.state === 'published' ? 'Published' : 'Set aside'}
            {revision.title ? `: ${revision.title}` : ''}
          </span>
          <div>
            <a href={`${previewPath}?version=${revision.id}`} target="_blank" rel="noreferrer">
              View
            </a>
            <button type="button" disabled={busy} onClick={() => onRestore(revision)}>
              Restore as draft
            </button>
          </div>
        </li>
      ))}
    </ol>
  );
}
