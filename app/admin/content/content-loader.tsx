'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Thread } from '@/lib/content';
import { AdminRequestError, errorMessage } from '../admin-request';
import { itemApi, type ContentKind, type LoadedItem, type Snapshot } from './content-api';
import ContentEditor from './content-editor';
import { blankSnapshot, formatMoment, KINDS, openPath } from './content-kinds';
import { draftBackup, readNewMark, type Backup } from './draft-backup';
import { sameSnapshot } from './draft-saver';

/** Items whose last text is still on its way to the server after their editor closed. */
const closing = new Map<string, Promise<void>>();

type Opened = { item: LoadedItem; snapshot: Snapshot; backup: Backup | null };

async function open(kind: ContentKind, id: string, signal: AbortSignal): Promise<Opened | null> {
  await closing.get(id);
  const store = draftBackup(kind, id);
  const backup = store.read();
  try {
    const item = await itemApi(kind, id).load(signal);
    const snapshot = (item.draft ?? item.live)!;
    const isKept = !backup || item.state === 'trashed' || sameSnapshot(backup.snapshot, snapshot);
    if (isKept && item.state !== 'trashed') store.clear();
    return { item, snapshot, backup: isKept ? null : backup };
  } catch (reason) {
    if (!(reason instanceof AdminRequestError) || reason.status !== 404) throw reason;
    const parentId = readNewMark(id);
    if (parentId === null && !backup) return null;
    const item: LoadedItem = { version: 0, draft: null, live: null, state: 'draft', trashedAt: null };
    return { item, snapshot: blankSnapshot(kind, parentId ?? ''), backup: backup && { ...backup, baseVersion: 0 } };
  }
}

export default function ContentLoader({ kind, id, threads }: { kind: ContentKind; id: string; threads: Thread[] }) {
  const [attempt, setAttempt] = useState(0);
  const [opened, setOpened] = useState<{ attempt: number; result: Opened | null } | null>(null);
  const [error, setError] = useState('');
  const api = useMemo(() => itemApi(kind, id), [kind, id]);

  useEffect(() => {
    const request = new AbortController();
    open(kind, id, request.signal).then(
      (result) => {
        if (!request.signal.aborted) {
          setError('');
          setOpened({ attempt, result });
        }
      },
      (reason) => {
        if (!request.signal.aborted) setError(errorMessage(reason));
      },
    );
    return () => request.abort();
  }, [kind, id, attempt]);

  const reload = () => setAttempt((current) => current + 1);

  if (error) {
    return (
      <div className="admin-unavailable" role="alert">
        <h2>{KINDS[kind].name} could not be opened</h2>
        <p>{error}</p>
        <button
          type="button"
          className="admin-button is-primary"
          onClick={() => {
            setError('');
            reload();
          }}
        >
          Try again
        </button>
      </div>
    );
  }
  // During a reload the earlier editor is gone, so nothing can be typed into it and then replaced.
  if (opened?.attempt !== attempt)
    return (
      <p className="content-quiet content-loading" role="status">
        Loading…
      </p>
    );
  if (!opened.result) {
    return (
      <div className="admin-unavailable" role="alert">
        <h2>This item no longer exists</h2>
        <button type="button" className="admin-button" onClick={() => openPath('/content')}>
          Back to content
        </button>
      </div>
    );
  }
  const { item, snapshot, backup } = opened.result;
  if (item.state === 'trashed')
    return (
      <TrashedItem
        title={snapshot.title}
        trashedAt={item.trashedAt}
        onRecover={async () => {
          await api.recover(item.version);
          reload();
        }}
      />
    );
  return (
    <ContentEditor
      key={opened.attempt}
      kind={kind}
      id={id}
      api={api}
      item={item}
      stored={snapshot}
      backup={backup}
      threads={threads}
      onReload={reload}
      onClosing={(saved) => {
        closing.set(id, saved);
        void saved.finally(() => {
          if (closing.get(id) === saved) closing.delete(id);
        });
      }}
    />
  );
}

function TrashedItem({
  title,
  trashedAt,
  onRecover,
}: {
  title: string;
  trashedAt: string | null;
  onRecover: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const recover = async () => {
    setBusy(true);
    setError('');
    try {
      await onRecover();
    } catch (reason) {
      setError(errorMessage(reason));
      setBusy(false);
    }
  };
  return (
    <div className="admin-unavailable">
      <h2>{title || 'Untitled'} is in the trash</h2>
      <p>
        {trashedAt ? `Moved there on ${formatMoment(trashedAt)}. ` : ''}Visitors can’t see it. Take it out of the trash
        to edit or publish it.
      </p>
      {error && (
        <p className="admin-save-error" role="alert">
          {error}
        </p>
      )}
      <div className="content-choices">
        <button type="button" className="admin-button is-primary" disabled={busy} onClick={() => void recover()}>
          Take out of the trash
        </button>
        <button type="button" className="admin-button" onClick={() => openPath('/content')}>
          Back to content
        </button>
      </div>
    </div>
  );
}
