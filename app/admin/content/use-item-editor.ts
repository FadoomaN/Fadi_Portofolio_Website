'use client';

import { useEffect, useRef, useState } from 'react';
import { randomUuid } from '@/lib/uuid';
import { AdminRequestError } from '../admin-request';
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
import { copyOf, itemPath, openPath, projectPath, slugFrom } from './content-kinds';
import { draftBackup, type Backup } from './draft-backup';
import { DraftSaver, type SaveState } from './draft-saver';
import { outlineBody, type Outline } from './log-outlines';
import { saveTemplate } from './template-api';

export type OpenedItem = {
  kind: ContentKind;
  id: string;
  api: ItemApi;
  item: LoadedItem;
  /** What the server has. */
  stored: Snapshot;
  /** Text on this device that the server does not have. */
  backup: Backup | null;
  /** Opens the item again, after something other than the text changed. */
  onReload: () => void;
  /** Gives the last save, which can still run when the editor is gone. */
  onClosing: (saved: Promise<void>) => void;
};

const releaseTitle = (version: unknown) => (version ? `Version ${version}` : '');

function homeOf(kind: ContentKind, id: string, { fields }: Snapshot, isStored: boolean) {
  const projectId = kind === 'project' && isStored ? id : kind === 'devlog' && fields.projectId;
  return projectId ? { name: 'Project', path: projectPath(String(projectId)) } : { name: 'Content', path: '/content' };
}

/** Holds the text of one item, saves it while the owner writes, and does what the buttons ask for. */
export function useItemEditor({ kind, id, api, item, stored, backup, onReload, onClosing }: OpenedItem) {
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
  const action = useAction();
  const newest = useRef(snapshot);
  const [wasPublic, setWasPublic] = useState(Boolean(item.live));
  const previewPath = `/preview/${kind}/${id}`;

  useUnsavedChanges(save.status === 'failed' || save.status === 'conflict');

  const edit = (changes: Partial<Snapshot>) => {
    newest.current = { ...newest.current, ...changes };
    setSnapshot(newest.current);
    setState((current) => (current === 'live' ? 'changed' : current));
    action.clear();
    saver.edit(newest.current);
  };

  const editTitle = (title: string) => {
    // The address follows the title until visitors may have it.
    const followsTitle = !wasPublic && snapshot.slug === slugFrom(snapshot.title);
    edit(followsTitle ? { title, slug: slugFrom(title) } : { title });
  };

  /** A release is called after its version until the owner gives it another title. */
  const editVersion = (version: string) => {
    const { title, fields } = newest.current;
    if (!title || title === releaseTitle(fields.version)) editTitle(releaseTitle(version));
    edit({ fields: { ...newest.current.fields, version } });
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
        if (reason instanceof AdminRequestError && reason.field) setPanel('details');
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
      await itemApi(kind, copyId).saveDraft(copyOf(kind, snapshot, title), 0);
      openPath(itemPath(kind, copyId));
    });
  const saveAsTemplate = (name: string) =>
    run(async () => {
      await saveTemplate(kind, name, newest.current);
      return 'Saved as a template.';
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
  const startFrom = ({ tag, headings }: Outline) => {
    const body = outlineBody(headings);
    edit({ body, fields: { ...newest.current.fields, tag: newest.current.fields.tag || tag } });
    setContent(({ key }) => ({ key: key + 1, body }));
  };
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

  const failed = save.status === 'failed' && save.field ? save : null;
  return {
    snapshot,
    content,
    state,
    save,
    action,
    panel,
    previewPath,
    // A page from an earlier editor has no version of its own yet.
    isStored: saver.version > 0 || Boolean(item.live),
    isPublic: state === 'live' || state === 'changed',
    isPlaced: wasPublic,
    /** Why the last scheduled publication failed, until the item is changed. */
    scheduleError: saver.version === item.version ? item.schedule?.error : null,
    problemOf: (field: string) => action.problemOf(field) || (failed?.field === field ? failed.message : ''),
    togglePanel: (name: 'details' | 'history') => setPanel(panel === name ? null : name),
    edit,
    editTitle,
    editVersion,
    /** Where the item belongs: its project, or the list of all content. */
    home: homeOf(kind, id, snapshot, saver.version > 0 || Boolean(item.live)),
    saveAgain: () => void saver.flush(),
    publish,
    schedule,
    unpublish,
    trash,
    discard,
    duplicate,
    saveAsTemplate,
    restore,
    startFrom,
    preview,
    keepMine,
    takeOther,
  };
}

export type ItemEditor = ReturnType<typeof useItemEditor>;
