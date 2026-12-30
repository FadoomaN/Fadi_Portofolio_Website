'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Thread } from '@/lib/content';
import { AdminRequestError, errorMessage } from '../admin-request';
import DeleteButton from '../components/delete-button';
import { useAction } from '../use-action';
import { itemApi, type ContentKind, type LoadedItem, type Schedule, type Snapshot } from './content-api';
import ContentEditor from './content-editor';
import { blankSnapshot, formatMoment, homeOf, KINDS, openPath } from './content-kinds';
import { draftBackup, readNewMark, type Backup } from './draft-backup';
import { sameSnapshot } from './draft-saver';

/** Items whose last text is still on its way to the server after their editor closed. */
const closing = new Map<string, Promise<void>>();

type Opened = {
  item: LoadedItem;
  snapshot: Snapshot;
  backup: Backup | null;
  /** The item is closed, and this device has text for it that was never saved. */
  isTextWaiting?: boolean;
};

/** An item that cannot be edited as it is. Text that only this device has waits until it can. */
const isClosed = ({ state, schedule }: LoadedItem) => state === 'trashed' || Boolean(schedule && !schedule.error);

async function open(kind: ContentKind, id: string, signal: AbortSignal): Promise<Opened | null> {
  await closing.get(id);
  const store = draftBackup(kind, id);
  const backup = store.read();
  try {
    const item = await itemApi(kind, id).load(signal);
    const snapshot = (item.draft ?? item.live)!;
    const isNewer = Boolean(backup) && !sameSnapshot(backup!.snapshot, snapshot);
    if (isClosed(item)) return { item, snapshot, backup: null, isTextWaiting: isNewer };
    if (!isNewer) store.clear();
    return { item, snapshot, backup: isNewer ? backup : null };
  } catch (reason) {
    if (!(reason instanceof AdminRequestError) || reason.status !== 404) throw reason;
    const newFields = readNewMark(id);
    if (newFields === null && !backup) return null;
    const item: LoadedItem = {
      version: 0,
      draft: null,
      live: null,
      state: 'draft',
      trashedAt: null,
      schedule: null,
      publicPath: null,
    };
    return { item, snapshot: blankSnapshot(kind, newFields ?? {}), backup: backup && { ...backup, baseVersion: 0 } };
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
  const { item, snapshot, backup, isTextWaiting } = opened.result;
  if (item.state === 'trashed')
    return (
      <TrashedItem
        title={snapshot.title}
        trashedAt={item.trashedAt}
        home={homeOf(kind, id, snapshot, kind !== 'project')}
        onRecover={async () => {
          await api.recover(item.version);
          reload();
        }}
        onDestroy={async () => {
          await api.destroy(item.version);
          draftBackup(kind, id).clear();
        }}
      />
    );
  if (item.schedule && isClosed(item))
    return (
      <ScheduledItem
        title={snapshot.title}
        schedule={item.schedule}
        isTextWaiting={isTextWaiting}
        previewPath={`/preview/${kind}/${id}`}
        onCancel={api.cancelSchedule}
        onReload={reload}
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

type TrashedProps = {
  title: string;
  /** Where the owner goes from here. */
  home: { name: string; path: string };
  trashedAt: string | null;
  onRecover: () => Promise<void>;
  onDestroy: () => Promise<unknown>;
};

function TrashedItem({ title, trashedAt, home, onRecover, onDestroy }: TrashedProps) {
  const action = useAction();
  const destroy = () =>
    void action.run(async () => {
      await onDestroy();
      openPath('/content/trash');
    });
  return (
    <div className="admin-unavailable">
      <h2>{title || 'Untitled'} is in the trash</h2>
      <p>
        {trashedAt ? `Moved there on ${formatMoment(trashedAt)}, and deleted for good after 30 days. ` : ''}Visitors
        can’t see it. Take it out of the trash to edit or publish it.
      </p>
      {action.error && (
        <p className="admin-save-error" role="alert">
          {action.error}
        </p>
      )}
      <div className="content-choices">
        <button
          type="button"
          className="admin-button is-primary"
          disabled={action.busy}
          onClick={() => void action.run(onRecover)}
        >
          Take out of the trash
        </button>
        <DeleteButton
          kind="item"
          title={title}
          consequence="is deleted with its history. This can’t be undone."
          disabled={action.busy}
          onDelete={destroy}
        />
        <button type="button" className="admin-button" onClick={() => openPath(home.path)}>
          Back to {home.name.toLowerCase()}
        </button>
      </div>
    </div>
  );
}

type ScheduledProps = {
  title: string;
  schedule: Schedule;
  isTextWaiting?: boolean;
  previewPath: string;
  onCancel: () => Promise<unknown>;
  onReload: () => void;
};

function ScheduledItem({ title, schedule, isTextWaiting, previewPath, onCancel, onReload }: ScheduledProps) {
  const action = useAction();
  const cancel = () =>
    void action.run(async () => {
      try {
        await onCancel();
      } catch (reason) {
        // It was published in the meantime, so the editor shows what is true now.
        if (!(reason instanceof AdminRequestError) || reason.code !== 'conflict') throw reason;
      }
      onReload();
    });
  return (
    <div className="admin-unavailable">
      <h2>{title || 'Untitled'} is scheduled</h2>
      <p>
        It becomes public on {formatMoment(schedule.publishAt)}
        {schedule.announce && ', and is shared as an update'}. It can’t be changed until then, unless you cancel.
      </p>
      {isTextWaiting && <p>This device also has newer text that was never saved. You see it when you cancel.</p>}
      {action.error && (
        <p className="admin-save-error" role="alert">
          {action.error}
        </p>
      )}
      <div className="content-choices">
        <button type="button" className="admin-button is-primary" disabled={action.busy} onClick={cancel}>
          Cancel to edit
        </button>
        <a className="admin-button" href={previewPath} target="_blank" rel="noreferrer">
          Preview
        </a>
        <button type="button" className="admin-button" onClick={() => openPath('/content')}>
          Back to content
        </button>
      </div>
    </div>
  );
}
