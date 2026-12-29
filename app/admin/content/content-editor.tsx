'use client';

import { useEffect, useRef, useState } from 'react';
import type { Thread } from '@/lib/content';
import { randomUuid } from '@/lib/uuid';
import { AdminRequestError } from '../admin-request';
import { MenuItem, ToolbarMenu } from '../rich-text-toolbar';
import { useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';
import {
  itemApi,
  type ContentKind,
  type ContentState,
  type ItemApi,
  type LoadedItem,
  type Revision,
  type Snapshot,
} from './content-api';
import ContentDetails from './content-details';
import ContentHistory from './content-history';
import { itemPath, KINDS, openPath, slugFrom, STATES } from './content-kinds';
import DocumentEditor from './document-editor';
import ScheduleDialog from './schedule-dialog';
import { draftBackup, type Backup } from './draft-backup';
import { DraftSaver, type SaveState } from './draft-saver';

type Props = {
  kind: ContentKind;
  id: string;
  api: ItemApi;
  item: LoadedItem;
  /** What the server has. */
  stored: Snapshot;
  /** Text on this device that the server does not have. */
  backup: Backup | null;
  threads: Thread[];
  /** Opens the item again, after something other than the text changed. */
  onReload: () => void;
  /** Gives the last save, which can still run when the editor is gone. */
  onClosing: (saved: Promise<void>) => void;
};

export default function ContentEditor({ kind, id, api, item, stored, backup, threads, onReload, onClosing }: Props) {
  const isOutdated = Boolean(backup) && backup!.baseVersion !== item.version;
  const [snapshot, setSnapshot] = useState(backup?.snapshot ?? stored);
  const [content, setContent] = useState({ key: 0, body: snapshot.body });
  const [state, setState] = useState<ContentState>(item.state);
  const [save, setSave] = useState<SaveState>(
    isOutdated ? { status: 'conflict', current: { version: item.version, snapshot: stored } } : { status: 'saved' },
  );
  const [saver] = useState(
    () =>
      new DraftSaver({
        version: item.version,
        write: api.saveDraft,
        backup: draftBackup(kind, id),
        onState: setSave,
        isStopped: isOutdated,
      }),
  );
  const [panel, setPanel] = useState<'details' | 'history' | null>(() =>
    window.matchMedia('(min-width: 64rem)').matches ? 'details' : null,
  );
  const [refused, setRefused] = useState<{ field: string; message: string } | null>(null);
  const [confirming, setConfirming] = useState<'discard' | 'trash' | null>(null);
  const [isScheduling, setScheduling] = useState(false);
  const action = useAction();
  const newest = useRef(snapshot);
  const [wasPublic, setWasPublic] = useState(Boolean(item.live));
  const previewPath = `/preview/${kind}/${id}`;

  useUnsavedChanges(save.status === 'failed' || save.status === 'conflict');

  const edit = (changes: Partial<Snapshot>) => {
    newest.current = { ...newest.current, ...changes };
    setSnapshot(newest.current);
    setState((current) => (current === 'live' ? 'changed' : current));
    setRefused(null);
    action.clear();
    saver.edit(newest.current);
  };

  const editTitle = (title: string) => {
    // The address follows the title until visitors may have it.
    const followsTitle = !wasPublic && snapshot.slug === slugFrom(snapshot.title);
    edit(followsTitle ? { title, slug: slugFrom(title) } : { title });
  };

  useEffect(() => {
    if (backup && !isOutdated) saver.edit(backup.snapshot);
    const onVisibility = () => void saver.flush({ keepalive: document.visibilityState === 'hidden' });
    const onOnline = () => void saver.flush();
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      void saver.flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('keydown', onKeyDown);
      onClosing(saver.close());
    };
    // The loader gives this component a new key for another item, so these never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Shows a refused field where the owner can correct it. */
  const run = (task: () => Promise<string | void>) =>
    action.run(async () => {
      try {
        return await task();
      } catch (reason) {
        // The message about the two versions already says this.
        if (reason instanceof AdminRequestError && reason.code === 'conflict') return;
        if (reason instanceof AdminRequestError && reason.field) {
          setRefused({ field: reason.field, message: reason.message });
          setPanel('details');
        }
        throw reason;
      }
    });

  const publish = (announce = false) =>
    run(async () => {
      let published = newest.current;
      await saver.run((baseVersion) => {
        published = newest.current;
        return api.publish(baseVersion, announce);
      });
      setState(newest.current === published ? 'live' : 'changed');
      setWasPublic(true);
      return announce ? 'Published, and shared as an update.' : 'Published.';
    });
  const schedule = (publishAt: string, announce: boolean) =>
    run(async () => {
      if (!(await saver.saveAll()))
        throw new Error('Nothing was scheduled, because your newest text is not saved yet.');
      try {
        await api.schedule(saver.version, publishAt, announce);
      } catch (reason) {
        if (reason instanceof AdminRequestError && reason.code === 'conflict')
          throw new Error('Nothing was scheduled, because this was changed somewhere else. Reload the page to see it.');
        throw reason;
      }
      onReload();
    });
  const unpublish = () =>
    run(async () => {
      await saver.run(api.unpublish);
      setState('archived');
      return 'Visitors can no longer see this page.';
    });
  const trash = () =>
    run(async () => {
      await saver.run(api.trash);
      onReload();
    });
  const discard = () =>
    run(async () => {
      const { version } = await saver.run(api.discardDraft);
      saver.moveTo(version);
      onReload();
    });
  const duplicate = () =>
    run(async () => {
      const copyId = randomUuid();
      const title = `${snapshot.title} (copy)`;
      const fields = kind === 'project' ? { ...snapshot.fields, featured: false } : snapshot.fields;
      await itemApi(kind, copyId).saveDraft({ ...snapshot, title, slug: slugFrom(title), fields }, 0);
      openPath(itemPath(kind, copyId));
    });
  const restore = (revision: Revision) =>
    run(async () => {
      const earlier = await api.revision(revision.id);
      // The text of now is kept in the history as well, unless it is already there.
      if (state !== 'live') await api.setAside(newest.current);
      edit(earlier.snapshot);
      setContent(({ key }) => ({ key: key + 1, body: earlier.snapshot.body }));
      return 'Restored as a draft.';
    });
  const preview = () => {
    // Opened at once, because browsers block a window that opens after a wait.
    const tab = window.open('', '_blank');
    void run(async () => {
      if (await saver.saveAll()) {
        if (tab) tab.location.href = previewPath;
        return;
      }
      tab?.close();
      throw new Error('The preview needs your newest text, which is not saved yet.');
    });
  };

  const keepMine = () =>
    run(async () => {
      if (save.status !== 'conflict') return;
      await api.setAside(save.current.snapshot);
      if (await saver.overwrite(newest.current, save.current.version)) onReload();
    });
  const takeOther = () =>
    run(async () => {
      if (save.status !== 'conflict') return;
      await api.setAside(newest.current);
      saver.moveTo(save.current.version);
      onReload();
    });

  // A page from an earlier editor has no version of its own yet.
  const isStored = saver.version > 0 || Boolean(item.live);
  const isPublic = state === 'live' || state === 'changed';
  const problem =
    refused ?? (save.status === 'failed' && save.field ? { field: save.field, message: save.message } : null);

  return (
    <div className="content-editor">
      <header className="content-bar">
        <button type="button" className="content-back" onClick={() => openPath('/content')}>
          ← Content
        </button>
        <p className="content-state">
          <strong>{STATES[state]}</strong> <SaveStatus save={save} isStored={isStored} />
        </p>
        <div className="content-actions">
          <button
            type="button"
            className="admin-button"
            aria-pressed={panel === 'details'}
            onClick={() => setPanel(panel === 'details' ? null : 'details')}
          >
            Details
          </button>
          <button
            type="button"
            className="admin-button"
            aria-pressed={panel === 'history'}
            disabled={!isStored}
            onClick={() => setPanel(panel === 'history' ? null : 'history')}
          >
            History
          </button>
          <button type="button" className="admin-button" disabled={action.busy || !isStored} onClick={preview}>
            Preview
          </button>
          <ToolbarMenu label="More" title="More actions" className="is-right">
            {(close) => (
              <>
                {state === 'changed' && (
                  <MenuItem
                    disabled={action.busy || save.status === 'conflict'}
                    onSelect={() => {
                      close();
                      void publish(true);
                    }}
                  >
                    Publish and share as an update
                  </MenuItem>
                )}
                {state !== 'live' && (
                  <MenuItem
                    disabled={action.busy || save.status === 'conflict'}
                    onSelect={() => {
                      close();
                      setScheduling(true);
                    }}
                  >
                    Publish later
                  </MenuItem>
                )}
                {isPublic && (
                  <MenuItem
                    onSelect={() => {
                      close();
                      void unpublish();
                    }}
                  >
                    Unpublish
                  </MenuItem>
                )}
                {state === 'changed' && (
                  <MenuItem
                    onSelect={() => {
                      close();
                      setConfirming('discard');
                    }}
                  >
                    Discard changes
                  </MenuItem>
                )}
                <MenuItem
                  onSelect={() => {
                    close();
                    void duplicate();
                  }}
                >
                  Duplicate
                </MenuItem>
                {isStored && (
                  <MenuItem
                    onSelect={() => {
                      close();
                      setConfirming('trash');
                    }}
                  >
                    Move to trash
                  </MenuItem>
                )}
              </>
            )}
          </ToolbarMenu>
          <button
            type="button"
            className="admin-button is-primary"
            disabled={action.busy || state === 'live' || save.status === 'conflict'}
            onClick={() => void publish()}
          >
            {action.busy ? 'Working…' : state === 'changed' ? 'Publish changes' : 'Publish'}
          </button>
        </div>
      </header>

      {save.status === 'conflict' && (
        <div className="content-message is-problem" role="alert">
          <p>
            <strong>This was changed somewhere else.</strong> Your text is still here. Choose which version to continue
            with. The other one is kept in the history.
          </p>
          <div className="content-choices">
            <button
              type="button"
              className="admin-button is-primary"
              disabled={action.busy}
              onClick={() => void keepMine()}
            >
              Continue with this text
            </button>
            <button type="button" className="admin-button" disabled={action.busy} onClick={() => void takeOther()}>
              Use the other version
            </button>
          </div>
        </div>
      )}
      {save.status === 'failed' && (
        <div className="content-message is-problem" role="alert">
          <p>{save.message} Your text is kept on this device.</p>
          <button type="button" className="admin-button" onClick={() => void saver.flush()}>
            Save again
          </button>
        </div>
      )}
      {confirming && (
        <div
          className="content-message"
          role="alertdialog"
          aria-label={confirming === 'trash' ? 'Move to trash' : 'Discard changes'}
        >
          <p>
            {confirming === 'trash'
              ? `${isPublic ? 'Visitors will no longer see this page. ' : ''}You can take it out of the trash again.`
              : 'The draft is replaced by the version that visitors see.'}
          </p>
          <div className="content-choices">
            <button
              type="button"
              autoFocus
              className="admin-button is-danger"
              onClick={() => {
                setConfirming(null);
                void (confirming === 'trash' ? trash() : discard());
              }}
            >
              {confirming === 'trash' ? 'Move to trash' : 'Discard changes'}
            </button>
            <button type="button" className="admin-button" onClick={() => setConfirming(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {isScheduling && (
        <ScheduleDialog
          isUpdate={state === 'changed'}
          onSchedule={(publishAt, announce) => void schedule(publishAt, announce)}
          onClose={() => setScheduling(false)}
        />
      )}
      {item.schedule?.error && saver.version === item.version && (
        <p className="content-message is-problem" role="alert">
          It was not published at the chosen time. {item.schedule.error}
        </p>
      )}
      {action.error && (
        <p className="content-message is-problem" role="alert">
          {action.error}
        </p>
      )}
      <p className={action.notice ? 'content-message' : 'content-message is-empty'} role="status">
        {action.notice}
      </p>

      <div className={`content-columns${panel ? ' has-panel' : ''}`}>
        <div className="content-document">
          <DocumentEditor key={content.key} initial={content.body} onChange={(body) => edit({ body })}>
            <textarea
              className="content-title"
              aria-label="Title"
              placeholder={`${KINDS[kind].name} title`}
              rows={1}
              maxLength={160}
              value={snapshot.title}
              onChange={(event) => editTitle(event.target.value.replace(/\s*\n\s*/g, ' '))}
            />
          </DocumentEditor>
        </div>
        {panel && (
          <aside className="content-panel" aria-label={panel === 'details' ? 'Details' : 'History'}>
            <h2>{panel === 'details' ? 'Details' : 'History'}</h2>
            {panel === 'details' ? (
              <ContentDetails
                key={content.key}
                kind={kind}
                snapshot={snapshot}
                problem={problem}
                threads={threads}
                isPlaced={wasPublic}
                onChange={edit}
              />
            ) : (
              <ContentHistory
                key={`${state}-${content.key}`}
                api={api}
                previewPath={previewPath}
                busy={action.busy || save.status === 'conflict'}
                onRestore={(revision) => void restore(revision)}
              />
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

function SaveStatus({ save, isStored }: { save: SaveState; isStored: boolean }) {
  if (save.status === 'failed' || save.status === 'conflict') return <span className="is-problem">Not saved</span>;
  if (save.status !== 'saved') return <span>Saving…</span>;
  return <span>{isStored ? 'All changes saved' : 'Nothing written yet'}</span>;
}
