'use client';

import { randomUuid } from '@/lib/uuid';
import { useState } from 'react';
import { Loading, useLoaded } from '../use-loaded';
import { BLOCKS, type SharedBlock } from './block-api';
import BlockEditor from './block-editor';
import BlockList from './block-list';

/** Shows what the address names: `/content/blocks`, `/content/blocks/new` or `/content/blocks/<id>`. */
export default function BlockSection({ id }: { id?: string }) {
  if (!id) return <BlockList />;
  return id === 'new' ? <NewBlock /> : <StoredBlock key={id} id={id} />;
}

function NewBlock() {
  const [id] = useState(randomUuid);
  return <BlockEditor id={id} stored={null} />;
}

function StoredBlock({ id }: { id: string }) {
  const { result, error, retry } = useLoaded<SharedBlock>(`${BLOCKS}/${id}`);
  return result ? <BlockEditor id={id} stored={result} /> : <Loading error={error} retry={retry} />;
}
