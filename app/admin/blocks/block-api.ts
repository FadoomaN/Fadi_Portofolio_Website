import type { RichTextDocument } from '@/lib/rich-text';
import { adminRequest } from '../admin-request';
import type { ContentKind } from '../content/content-api';

/** An article or template that shows a block. */
export type BlockUse = {
  kind: ContentKind | 'template';
  id: string;
  title: string;
  state: 'public' | 'draft' | 'trashed';
};
export type ListedBlock = { id: string; name: string; updatedAt: string; usedOn: BlockUse[] };
export type SharedBlock = ListedBlock & { document: RichTextDocument };

export const BLOCKS = '/api/admin/blocks';
export const BLOCK_LIST = '/content/blocks';
export const NAME_MAX = 80;

export const blockPath = (id: string) => `${BLOCK_LIST}/${id}`;

type Changes = Pick<SharedBlock, 'name' | 'document'>;

/** `updatedAt` is that of the version being replaced, or null for a new block. */
export const saveBlock = (id: string, changes: Changes, updatedAt: string | null) =>
  adminRequest<SharedBlock>(`${BLOCKS}/${id}`, 'The block was not saved.', {
    method: 'PUT',
    body: { ...changes, updatedAt },
    expects: 'updatedAt',
  });

export const deleteBlock = (id: string) =>
  adminRequest(`${BLOCKS}/${id}`, 'The block was not deleted.', { method: 'DELETE', body: {} });
