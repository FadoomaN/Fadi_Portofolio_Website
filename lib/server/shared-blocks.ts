import { readBlockDocument } from '@/lib/content-document';
import { InputError } from '@/lib/input-error';
import type { RichTextDocument } from '@/lib/rich-text';
import { conflict, RouteError, type AdminDatabase } from './admin-route';
import type { ContentKind } from './content-snapshot';
import { readText } from './form-fields';
import { deleteOwnRow, loadOwnRow, saveOwnRow } from './own-rows';
import { result } from './query';

const LISTED = 'id,name,updatedAt:updated_at';
const BLOCKS = {
  table: 'shared_blocks',
  columns: `${LISTED},document`,
  gone: 'This block no longer exists.',
};
type ListedBlock = { id: string; name: string; updatedAt: string };
type Block = ListedBlock & { document: RichTextDocument };

/** A page, draft or template that shows a block. What is in the trash counts, because it can come back. */
type Usage = { kind: ContentKind | 'template'; id: string; title: string; state: 'public' | 'draft' | 'trashed' };
type UsageRow = Omit<Usage, 'id'> & { block_id: string; item_id: string };

async function loadUsage(db: AdminDatabase) {
  const rows = (result(await db.rpc('shared_block_usage')) ?? []) as UsageRow[];
  return (blockId: string): Usage[] =>
    rows
      .filter(({ block_id }) => block_id === blockId)
      .map(({ kind, item_id, title, state }) => ({ kind, id: item_id, title, state }))
      .sort((one, other) => one.title.localeCompare(other.title));
}

export async function listBlocks(db: AdminDatabase) {
  const [blocks, usedOn] = await Promise.all([
    db.from('shared_blocks').select(LISTED).order('name').order('id').then(result),
    loadUsage(db),
  ]);
  return ((blocks ?? []) as ListedBlock[]).map((block) => ({ ...block, usedOn: usedOn(block.id) }));
}

export async function loadBlock(db: AdminDatabase, id: string) {
  const [block, usedOn] = await Promise.all([loadOwnRow<Block>(db, BLOCKS, id), loadUsage(db)]);
  return { ...block, usedOn: usedOn(id) };
}

/** Every page that shows the block changes with it. */
export async function saveBlock(db: AdminDatabase, id: string, body: Record<string, unknown>) {
  const name = readText(body, 'name', 'The name', 80);
  if (!name) throw new InputError('Give the block a name.', 'name');
  const document = readBlockDocument(body.document);
  await requireFreeName(db, id, name);
  try {
    await saveOwnRow<Block>(db, BLOCKS, id, { name, document }, body);
  } catch (reason) {
    if (reason instanceof RouteError && reason.failure.code === 'conflict') throw conflict(await loadBlock(db, id));
    throw reason;
  }
  return loadBlock(db, id);
}

async function requireFreeName(db: AdminDatabase, id: string, name: string) {
  const sameName = result(await db.from('shared_blocks').select('id').eq('name', name).maybeSingle());
  if (sameName && sameName.id !== id) throw new InputError('Another block already has this name.', 'name');
}

export async function deleteBlock(db: AdminDatabase, id: string) {
  const usedOn = (await loadUsage(db))(id);
  if (usedOn.length) {
    throw new RouteError(409, {
      error: 'This block is still in use. Remove it there first.',
      code: 'in_use',
      current: usedOn,
    });
  }
  await deleteOwnRow(db, BLOCKS, id);
}
