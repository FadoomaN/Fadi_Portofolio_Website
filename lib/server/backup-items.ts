import type { ProjectBlock } from '@/lib/projects';
import { CONTENT_KINDS, fromLiveRow, type ContentKind, type Snapshot } from './content-snapshot';

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;

/** An item in the shape of the editor, so that a draft can be made of it again. */
export type BackupItem = { kind: ContentKind; id: string; isPublic: boolean; snapshot: Snapshot };
type LiveItem = { row: Row; blocks: ProjectBlock[] };

function groupBy(rows: Row[], column: string) {
  const groups = new Map<unknown, Row[]>();
  for (const row of rows) {
    const group = groups.get(row[column]);
    if (group) group.push(row);
    else groups.set(row[column], [row]);
  }
  return groups;
}

function withBlocks(rows: Row[], blocks: Row[], owner: string): LiveItem[] {
  const blocksOf = groupBy(
    blocks.toSorted((a, b) => Number(a.sort_order) - Number(b.sort_order)),
    owner,
  );
  return rows.map((row) => ({ row, blocks: (blocksOf.get(row.id) ?? []) as ProjectBlock[] }));
}

/** The text of a story is in its entry, and the pictures of an earlier one beside that. */
function withEntries(tables: Tables): LiveItem[] {
  const entriesOf = groupBy(tables.thread_entries, 'subthread_id');
  const mediaOf = groupBy(tables.thread_media, 'entry_id');
  return tables.thread_subthreads.map((story) => {
    const entries = entriesOf.get(story.id) ?? [];
    const thread_entries = entries.map((entry) => ({ ...entry, thread_media: mediaOf.get(entry.id) ?? [] }));
    return { row: { ...story, thread_entries }, blocks: [] };
  });
}

function liveItems(tables: Tables): Record<ContentKind, LiveItem[]> {
  const projects = tables.threads.filter(({ destination }) => destination === 'projects');
  return {
    journey: withEntries(tables),
    project: withBlocks(projects, tables.project_blocks, 'project_id'),
    devlog: withBlocks(tables.project_dev_logs, tables.project_devlog_blocks, 'devlog_id'),
    news: withBlocks(tables.manual_news, [], 'id'),
  };
}

/** The latest text of every item in the copied tables: its draft, or what is public. The trash is left out. */
export function backupItems(tables: Tables): BackupItem[] {
  const live = liveItems(tables);
  return CONTENT_KINDS.flatMap((kind) => {
    const liveById = new Map(live[kind].map((item) => [item.row.id as string, item]));
    const stored = tables.content_items.filter((item) => item.kind === kind);
    const storedById = new Map(stored.map((item) => [item.id as string, item]));
    const ids = new Set([...liveById.keys(), ...storedById.keys()]);

    return [...ids].flatMap((id): BackupItem[] => {
      const item = storedById.get(id);
      const published = liveById.get(id);
      if (item?.trashed_at) return [];
      const draft = item?.draft as Snapshot | null | undefined;
      const snapshot = draft ?? (published && fromLiveRow(kind, published.row, published.blocks));
      if (!snapshot) return [];
      return [{ kind, id, isPublic: published?.row.status === 'published', snapshot }];
    });
  });
}
