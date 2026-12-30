import type { SupabaseClient } from '@supabase/supabase-js';
import { expect, test, vi } from 'vitest';
import type { RichTextDocument, RichTextNode } from '@/lib/rich-text';
import { fillSharedBlocks } from '@/lib/shared-blocks';

const paragraph = (text: string): RichTextNode => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const block = (id: string): RichTextNode => ({ type: 'sharedBlock', attrs: { id } });
const doc = (...content: RichTextNode[]): RichTextDocument => ({ type: 'doc', content });

/** A database with these blocks. It remembers which IDs were asked for. */
function databaseWith(stored: Record<string, RichTextDocument>) {
  const find = vi.fn(async (_column: string, ids: string[]) => ({
    data: ids.filter((id) => stored[id]).map((id) => ({ id, document: stored[id] })),
    error: null,
  }));
  return { find, db: { from: () => ({ select: () => ({ in: find }) }) } as unknown as SupabaseClient };
}

test('puts the text of a block in its place, in every article that uses it', async () => {
  const { db, find } = databaseWith({ one: doc(paragraph('first'), paragraph('second')) });
  const filled = await fillSharedBlocks(db, [
    { title: 'A', document: doc(paragraph('before'), block('one'), paragraph('after')) },
    { title: 'B', document: doc(block('one'), block('one')) },
    { title: 'C', document: null },
  ]);
  expect(filled).toEqual([
    { title: 'A', document: doc(paragraph('before'), paragraph('first'), paragraph('second'), paragraph('after')) },
    { title: 'B', document: doc(paragraph('first'), paragraph('second'), paragraph('first'), paragraph('second')) },
    { title: 'C', document: null },
  ]);
  expect(find).toHaveBeenCalledExactlyOnceWith('id', ['one']);
});

test('leaves out a block that no longer exists', async () => {
  const { db } = databaseWith({});
  expect(await fillSharedBlocks(db, [{ document: doc(paragraph('a'), block('gone')) }])).toEqual([
    { document: doc(paragraph('a')) },
  ]);
});

test('asks the database nothing when no article uses a block', async () => {
  const { db, find } = databaseWith({});
  const items = [{ document: doc(paragraph('a')) }, { document: null }];
  expect(await fillSharedBlocks(db, items)).toBe(items);
  expect(find).not.toHaveBeenCalled();
});
