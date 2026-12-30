import type { ProjectStage } from '@/lib/projects';
import type { ContentState } from '@/lib/server/content-items';
import type { ContentKind, Snapshot } from '@/lib/server/content-snapshot';
import { adminRequest } from '../admin-request';

export type LogKind = 'log' | 'release';
export type Change = { type: 'added' | 'changed' | 'fixed' | 'removed'; text: string };
export type { ContentKind, ContentState, Snapshot };

/** `error` says why an attempt to publish failed. */
export type Schedule = { publishAt: string; announce: boolean; error: string | null };

export type ListedItem = {
  id: string;
  kind: ContentKind;
  title: string;
  slug: string;
  state: ContentState;
  liveAt: string | null;
  editedAt: string;
  trashedAt: string | null;
  threadId?: string | null;
  projectId?: string | null;
  /** Only for a log or release of a project. */
  logKind?: LogKind;
  version?: string | null;
  entryDate?: string | null;
  /** Only for a project. */
  stage?: ProjectStage | null;
  schedule: Schedule | null;
};
export type LoadedItem = {
  version: number;
  draft: Snapshot | null;
  live: Snapshot | null;
  state: ContentState;
  trashedAt: string | null;
  schedule: Schedule | null;
  /** Where visitors read it, or null when they can't. Left out when it could not be looked up. */
  publicPath?: string | null;
};
export type Revision = { id: string; state: 'published' | 'set_aside'; title: string | null; createdAt: string };

const ITEMS = '/api/admin/items';

export const listItems = (query = '', signal?: AbortSignal) =>
  adminRequest<{ items: ListedItem[] }>(`${ITEMS}?${query}`, 'The content could not be loaded.', {
    method: 'GET',
    signal,
    expects: 'items',
  });

// Browsers refuse a request that outlives the page when it is larger than 64 KB.
const canOutlivePage = (snapshot: Snapshot) => new Blob([JSON.stringify(snapshot)]).size < 60_000;

/** The calls for one item. Each write names the version it is based on. */
export function itemApi(kind: ContentKind, id: string) {
  const path = `${ITEMS}/${kind}/${id}`;
  return {
    load: (signal?: AbortSignal) =>
      adminRequest<LoadedItem>(path, 'The item could not be loaded.', { method: 'GET', signal, expects: 'state' }),
    saveDraft: (snapshot: Snapshot, baseVersion: number, keepalive = false) =>
      adminRequest<{ version: number }>(`${path}/draft`, 'Your draft is not saved yet.', {
        method: 'PUT',
        body: { snapshot, baseVersion },
        keepalive: keepalive && canOutlivePage(snapshot),
        expects: 'version',
      }),
    discardDraft: (baseVersion: number) =>
      adminRequest<{ version: number }>(`${path}/draft`, 'The draft was not discarded.', {
        method: 'DELETE',
        body: { baseVersion },
        expects: 'version',
      }),
    /** `announce` lists a change to a public page as an update. A first publication is listed anyway. */
    publish: (baseVersion: number, announce: boolean) =>
      adminRequest<{ version: number; slug: string; publicPath?: string | null }>(
        `${path}/publish`,
        'Nothing was published.',
        {
          body: { baseVersion, announce },
          expects: 'version',
        },
      ),
    unpublish: (baseVersion: number) =>
      adminRequest<{ version: number }>(`${path}/unpublish`, 'The page is still public.', {
        body: { baseVersion },
        expects: 'version',
      }),
    trash: (baseVersion: number) =>
      adminRequest<{ version: number }>(`${path}/trash`, 'Nothing was moved to the trash.', {
        body: { baseVersion },
        expects: 'version',
      }),
    recover: (baseVersion: number) =>
      adminRequest<{ version: number }>(`${path}/recover`, 'The item is still in the trash.', {
        body: { baseVersion },
        expects: 'version',
      }),
    /** Deletes an item in the trash with its history. */
    destroy: (baseVersion: number) =>
      adminRequest(path, 'The item was not deleted.', { method: 'DELETE', body: { baseVersion } }),
    schedule: (baseVersion: number, publishAt: string, announce: boolean) =>
      adminRequest<{ schedule: Schedule }>(`${path}/schedule`, 'The item was not scheduled.', {
        method: 'PUT',
        body: { baseVersion, publishAt, announce },
        expects: 'schedule',
      }),
    cancelSchedule: () =>
      adminRequest(`${path}/schedule`, 'The item is still scheduled.', { method: 'DELETE', body: {} }),
    setAside: (snapshot: Snapshot) =>
      adminRequest<{ id: string }>(`${path}/set-aside`, 'The other version could not be kept.', {
        body: { snapshot },
        expects: 'id',
      }),
    revisions: () =>
      adminRequest<{ revisions: Revision[] }>(`${path}/revisions`, 'The history could not be loaded.', {
        method: 'GET',
        expects: 'revisions',
      }),
    revision: (revisionId: string) =>
      adminRequest<{ snapshot: Snapshot }>(`${path}/revisions/${revisionId}`, 'This version could not be loaded.', {
        method: 'GET',
        expects: 'snapshot',
      }),
  };
}

export type ItemApi = ReturnType<typeof itemApi>;
