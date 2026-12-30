'use client';

import { useEffect, useState } from 'react';
import { AdminRequestError, errorMessage } from '../admin-request';
import { itemApi, listItems, type ListedItem, type LoadedItem } from '../content/content-api';

type Loaded = { project: LoadedItem | null; entries: ListedItem[] };

/** Entries of the same day keep the order of the list, with the one edited last first. */
const newestFirst = (a: ListedItem, b: ListedItem) => String(b.entryDate).localeCompare(String(a.entryDate));

async function loadProject(id: string, signal: AbortSignal): Promise<Loaded> {
  const [project, { items }] = await Promise.all([
    itemApi('project', id)
      .load(signal)
      .catch((reason) => {
        if (reason instanceof AdminRequestError && reason.status === 404) return null;
        throw reason;
      }),
    listItems('kind=devlog', signal),
  ]);
  return { project, entries: items.filter(({ projectId }) => projectId === id).sort(newestFirst) };
}

/** Reads a project with its logs and releases. What is shown stays until a newer answer arrives. */
export function useProject(id: string) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    loadProject(id, request.signal).then(
      (result) => {
        if (request.signal.aborted) return;
        setError('');
        setLoaded(result);
      },
      (reason) => {
        if (!request.signal.aborted) setError(errorMessage(reason));
      },
    );
    return () => request.abort();
  }, [id, attempt]);

  return { loaded, error, reload: () => setAttempt((current) => current + 1) };
}
