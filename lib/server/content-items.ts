import { revalidatePath } from 'next/cache';
import type { DevLogKind, ProjectBlock, ProjectStage } from '@/lib/projects';
import { InputError } from '@/lib/input-error';
import { paragraphs } from '@/lib/content-document';
import { isUuid } from '@/lib/uuid';
import { RouteError, type AdminDatabase } from './admin-route';
import { CONTENT_KINDS, fromLiveRow, toLiveFields, type ContentKind, type Snapshot } from './content-snapshot';
import { allRows, result } from './query';

type ContentItem = {
  id: string;
  kind: ContentKind;
  version: number;
  draft: Snapshot | null;
  published_at: string | null;
  trashed_at: string | null;
  updated_at: string;
};
type LiveStatus = 'draft' | 'published' | 'archived';
export type ContentState = 'draft' | 'live' | 'changed' | 'archived' | 'trashed';

const TABLES = {
  journey: 'thread_subthreads',
  project: 'threads',
  devlog: 'project_dev_logs',
  news: 'manual_news',
} as const;
const BLOCKS = {
  journey: null,
  project: { table: 'project_blocks', key: 'project_id' },
  devlog: { table: 'project_devlog_blocks', key: 'devlog_id' },
  news: null,
} as const;

/** Stories and dev logs belong to a thread or project. The list names it like the snapshot does. */
const PARENTS: Partial<Record<ContentKind, { column: string; field: string }>> = {
  journey: { column: 'thread_id', field: 'threadId' },
  devlog: { column: 'project_id', field: 'projectId' },
};
type LiveRow = {
  id: string;
  title: string;
  slug: string;
  status: LiveStatus;
  updated_at: string;
  [column: string]: unknown;
};

const notFound = () =>
  new RouteError(404, { error: 'This item no longer exists. Refresh the list.', code: 'not_found' });

function readKind(value: string) {
  const kind = CONTENT_KINDS.find((candidate) => candidate === value);
  if (!kind) throw notFound();
  return kind;
}

export function readTarget(params: { kind: string; id: string }) {
  if (!isUuid(params.id)) throw notFound();
  return { kind: readKind(params.kind), id: params.id };
}

export function readBaseVersion(body: Record<string, unknown>) {
  const { baseVersion } = body;
  if (!Number.isInteger(baseVersion) || Number(baseVersion) < 0) {
    throw new RouteError(400, { error: 'The version is missing. Reload the page.', code: 'invalid' });
  }
  return Number(baseVersion);
}

function stateOf(
  item: (Pick<ContentItem, 'trashed_at'> & { draft: unknown }) | null,
  status: LiveStatus | undefined,
): ContentState {
  if (item?.trashed_at) return 'trashed';
  if (status === 'published') return item?.draft ? 'changed' : 'live';
  return status === 'archived' ? 'archived' : 'draft';
}

type Schedule = { publish_at: string; is_update: boolean; failure: string | null };
const SCHEDULE_FAILURES: Record<string, string> = {
  23505: 'It was not published, because its address is in use by something else.',
  23503: 'It was not published, because its thread or project no longer exists.',
};

/** When an item will be published, or why that failed. */
function presentSchedule(schedule: Schedule | null | undefined) {
  if (!schedule) return null;
  const { publish_at, is_update, failure } = schedule;
  return {
    publishAt: publish_at,
    announce: is_update,
    error: failure && (SCHEDULE_FAILURES[failure] ?? 'It was not published. Open it and publish it by hand.'),
  };
}

async function readItem(db: AdminDatabase, kind: ContentKind, id: string) {
  const blocks = BLOCKS[kind];
  const table = db.from(TABLES[kind]);
  const live = (kind === 'journey' ? table.select('*,thread_entries(*,thread_media(*))') : table.select('*')).eq(
    'id',
    id,
  );
  const [item, row, blockRows] = await Promise.all([
    db
      .from('content_items')
      .select('*,content_schedule(publish_at,is_update,failure)')
      .eq('id', id)
      .eq('kind', kind)
      .maybeSingle()
      .then(result),
    (kind === 'project' ? live.eq('destination', 'projects') : live).maybeSingle().then(result),
    blocks ? db.from(blocks.table).select('type,data').eq(blocks.key, id).order('sort_order').then(result) : [],
  ]);
  if (!item?.draft && !row) throw notFound();
  return {
    version: (item as ContentItem | null)?.version ?? 0,
    draft: (item as ContentItem | null)?.draft ?? null,
    live: row ? fromLiveRow(kind, row, (blockRows ?? []) as ProjectBlock[]) : null,
    state: stateOf(item, row?.status),
    trashedAt: (item as ContentItem | null)?.trashed_at ?? null,
    schedule: presentSchedule(item?.content_schedule),
    isFromEarlierEditor: Boolean(row) && !(kind === 'journey' ? row.thread_entries?.[0] : row)?.document,
  };
}

export async function loadItem(db: AdminDatabase, kind: ContentKind, id: string) {
  const { draft, live, version, state, trashedAt, schedule } = await readItem(db, kind, id);
  return { draft, live, version, state, trashedAt, schedule };
}

export async function loadRevision(db: AdminDatabase, itemId: string, revisionId: string) {
  const missing = new RouteError(404, { error: 'This version is no longer kept.', code: 'not_found' });
  if (!isUuid(revisionId)) throw missing;
  const revision = await db
    .from('content_revisions')
    .select('id,state,snapshot,createdAt:created_at')
    .eq('item_id', itemId)
    .eq('id', revisionId)
    .maybeSingle()
    .then(result);
  if (!revision) throw missing;
  return revision as { id: string; state: string; snapshot: Snapshot; createdAt: string };
}

/** Calls a database function and turns its errors into answers the editor understands. */
export async function callForItem<T>(
  db: AdminDatabase,
  kind: ContentKind,
  id: string,
  name: string,
  values: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await db.rpc(name, { p_kind: kind, p_id: id, ...values });
  if (!error) return data as T;
  switch (error.code) {
    case 'CV409': {
      const { version, draft, live } = await loadItem(db, kind, id);
      throw new RouteError(409, {
        error: 'This was changed somewhere else since you opened it.',
        code: 'conflict',
        current: { version, snapshot: draft ?? live },
      });
    }
    case '23505':
      throw new RouteError(400, { error: 'That address is already in use.', field: 'slug', code: 'invalid' });
    case '23503':
      throw new RouteError(400, {
        error: 'Choose a thread or project that still exists. A published item cannot move to another one.',
        code: 'invalid',
      });
    case '22023':
      throw new RouteError(400, { error: 'This item is in the trash or not ready to publish.', code: 'invalid' });
    case 'CV423':
      throw new RouteError(409, {
        error: 'This project still has dev logs. Move them to the trash first.',
        code: 'in_use',
        current: (await listKind(db, 'devlog')).filter((log) => log.projectId === id && log.state !== 'trashed'),
      });
    case 'CV424':
      throw new RouteError(400, { error: 'Move the item to the trash before deleting it.', code: 'invalid' });
    case 'CV425':
      throw new RouteError(409, {
        error: 'This item is scheduled. Cancel that before changing it.',
        code: 'scheduled',
      });
    case 'P0002':
      throw notFound();
    default:
      throw new Error(error.message);
  }
}

/** What the database needs to publish the latest text of an item. Fails when something is missing. */
async function preparePublication(db: AdminDatabase, kind: ContentKind, id: string, baseVersion: number) {
  const { version, draft, live, isFromEarlierEditor } = await readItem(db, kind, id);
  const snapshot = draft ?? live;
  if (!snapshot) throw notFound();
  // An outdated writer gets the conflict, not a complaint about a text it has not seen.
  const fields = version === baseVersion ? toLiveFields(kind, id, snapshot) : {};
  return {
    p_base_version: baseVersion,
    p_snapshot: snapshot,
    p_document: snapshot.body,
    p_fields: { ...fields, plain_text: paragraphs(snapshot.body) },
    p_replaced: isFromEarlierEditor ? live : null,
  };
}

/** An update is shared in the public list of what is new. Other edits leave that list alone. */
export async function publishItem(
  db: AdminDatabase,
  kind: ContentKind,
  id: string,
  baseVersion: number,
  isUpdate = false,
) {
  return callForItem<{ version: number; liveAt: string; slug: string; redirectedFrom: string | null }>(
    db,
    kind,
    id,
    isUpdate ? 'publish_content_update' : 'publish_content',
    await preparePublication(db, kind, id, baseVersion),
  );
}

const LATEST = Date.UTC(2100, 0);

/** Publishes later. The database does it, within a minute of the time. */
export async function scheduleItem(
  db: AdminDatabase,
  kind: ContentKind,
  id: string,
  baseVersion: number,
  publishAt: unknown,
  isUpdate = false,
) {
  const time = typeof publishAt === 'string' ? Date.parse(publishAt) : NaN;
  if (Number.isNaN(time) || time <= Date.now() || time >= LATEST)
    throw new InputError('Choose a time in the future.', 'publishAt');
  await callForItem(db, kind, id, 'schedule_content', {
    ...(await preparePublication(db, kind, id, baseVersion)),
    p_publish_at: new Date(time).toISOString(),
    p_is_update: isUpdate,
  });
  return (await loadItem(db, kind, id)).schedule;
}

export async function cancelSchedule(db: AdminDatabase, kind: ContentKind, id: string) {
  const cancelled = result(
    await db.from('content_schedule').delete().eq('item_id', id).select('item_id').maybeSingle(),
  );
  if (cancelled) return;
  throw new RouteError(409, {
    error: 'This is no longer scheduled. It may have been published already.',
    code: 'conflict',
    current: await loadItem(db, kind, id),
  });
}

export function refreshPublicPages(kind: ContentKind) {
  revalidatePath('/');
  revalidatePath({ journey: '/journey', project: '/projects', devlog: '/projects', news: '/news' }[kind], 'layout');
}

type ListedItem = {
  id: string;
  kind: ContentKind;
  state: ContentState;
  title: string;
  slug: string;
  threadId?: string | null;
  projectId?: string | null;
  /** Of a dev log. */
  logKind?: DevLogKind;
  version?: string | null;
  entryDate?: string | null;
  /** Of a project. */
  stage?: ProjectStage | null;
  liveAt: string | null;
  editedAt: string;
  trashedAt: string | null;
  schedule: ReturnType<typeof presentSchedule>;
};
type ListFilter = { kind: string | null; state: string | null; query: string };

export async function listItems(db: AdminDatabase, filter: ListFilter) {
  const kinds = filter.kind ? [readKind(filter.kind)] : CONTENT_KINDS;
  const lists = await Promise.all(kinds.map((kind) => listKind(db, kind)));
  const query = filter.query.trim().toLowerCase();
  return lists
    .flat()
    .filter((item) => (filter.state ? item.state === filter.state : item.state !== 'trashed'))
    .filter((item) => !query || item.title.toLowerCase().includes(query) || item.slug.includes(query))
    .sort((a, b) => Date.parse(b.editedAt) - Date.parse(a.editedAt));
}

/** What the list shows of a kind, next to what every item has. */
const LISTED_COLUMNS: Partial<Record<ContentKind, string>> = {
  project: 'project_stage,project_version',
  devlog: 'kind,version,entry_date',
};

/** The version of each project's latest public release. */
async function latestReleases(db: AdminDatabase) {
  const releases = await allRows((first, last) =>
    db
      .from('project_dev_logs')
      .select('project_id,version')
      .eq('kind', 'release')
      .eq('status', 'published')
      .order('entry_date')
      .order('created_at')
      .order('id')
      .range(first, last),
  );
  // The last one with the same project replaces the earlier ones.
  return new Map(releases.map(({ project_id, version }) => [project_id as string, version as string]));
}

async function listKind(db: AdminDatabase, kind: ContentKind) {
  const parent = PARENTS[kind];
  const columns = ['id,title,slug,status,updated_at', parent?.column, LISTED_COLUMNS[kind]].filter(Boolean).join();
  const [items, rows, releases] = await Promise.all([
    allRows((first, last) =>
      db
        .from('content_items')
        .select(
          'id,published_at,trashed_at,updated_at,draft->title,draft->slug,draft->fields,has_draft:draft->body->type,content_schedule(publish_at,is_update,failure)',
        )
        .eq('kind', kind)
        .order('id')
        .range(first, last),
    ),
    allRows((first, last) => {
      const live = db.from(TABLES[kind]).select<string, LiveRow>(columns).order('id').range(first, last);
      return kind === 'project' ? live.eq('destination', 'projects') : live;
    }),
    kind === 'project' ? latestReleases(db) : null,
  ]);
  const itemsById = new Map(items.map((item) => [item.id as string, item]));
  const rowsById = new Map(rows.map((row) => [row.id, row]));
  // An item without a draft or a live row was deleted in an earlier editor.
  const ids = new Set([
    ...rowsById.keys(),
    ...[...itemsById.values()].filter((item) => item.has_draft).map((item) => item.id as string),
  ]);
  return [...ids].map((id): ListedItem => {
    const item = itemsById.get(id);
    const row = rowsById.get(id);
    const fields = item?.has_draft ? (item.fields as Snapshot['fields'] | null) : null;
    const state = stateOf(item ? { trashed_at: item.trashed_at, draft: item.has_draft } : null, row?.status);
    return {
      id,
      kind,
      state,
      ...(parent && {
        [parent.field]: (item?.has_draft ? fields?.[parent.field] : row?.[parent.column]) ?? null,
      }),
      ...(kind === 'devlog' && {
        logKind: (fields?.kind ?? row?.kind ?? 'log') as DevLogKind,
        version: ((fields ? fields.version : row?.version) as string) || null,
        entryDate: ((fields ? fields.entryDate : row?.entry_date) as string) || null,
      }),
      ...(kind === 'project' && {
        stage: ((fields ? fields.stage : row?.project_stage) as ProjectStage) || null,
        version: releases?.get(id) ?? (((fields ? fields.version : row?.project_version) as string) || null),
      }),
      title: String((item?.has_draft ? item.title : row?.title) ?? ''),
      slug: String((item?.has_draft ? item.slug : row?.slug) ?? ''),
      liveAt: row?.status === 'published' ? (item?.published_at ?? row.updated_at) : null,
      editedAt: [item?.updated_at, row?.updated_at].filter(Boolean).sort().at(-1) as string,
      trashedAt: item?.trashed_at ?? null,
      schedule: presentSchedule(item?.content_schedule as unknown as Schedule | null),
    };
  });
}
