import type { SupabaseClient } from '@supabase/supabase-js';
import type { RichTextDocument } from './rich-text';
import { result } from './server/query';

type WithText = { document?: RichTextDocument | null };
type Blocks = Map<unknown, RichTextDocument>;

function blockIds(items: WithText[]) {
  const nodes = items.flatMap(({ document }) => document?.content ?? []);
  return [...new Set(nodes.filter(({ type }) => type === 'sharedBlock').map(({ attrs }) => attrs?.id))];
}

/** Puts the text of each block where it is used. A block that no longer exists leaves nothing behind. */
function insertBlocks(document: RichTextDocument, blocks: Blocks): RichTextDocument {
  const content = document.content.flatMap((node) =>
    node.type === 'sharedBlock' ? (blocks.get(node.attrs?.id)?.content ?? []) : [node],
  );
  return { ...document, content };
}

/** The same items, with the text of the shared blocks in their documents. */
export async function fillSharedBlocks<Item extends WithText>(db: SupabaseClient, items: Item[]): Promise<Item[]> {
  const ids = blockIds(items);
  if (!ids.length) return items;
  const rows = result(await db.from('shared_blocks').select('id,document').in('id', ids)) ?? [];
  const blocks: Blocks = new Map(rows.map(({ id, document }) => [id, document]));
  return items.map((item) => (item.document ? { ...item, document: insertBlocks(item.document, blocks) } : item));
}
