'use client';

import { Screen } from '../components/screen';
import { formatMoment, openPath } from '../content/content-kinds';
import { follow } from '../content/item-rows';
import { Loading, useLoaded } from '../use-loaded';
import { BLOCK_LIST, blockPath, BLOCKS, type ListedBlock } from './block-api';

const NEW_BLOCK = `${BLOCK_LIST}/new`;

export default function BlockList() {
  const { result, error, retry } = useLoaded<{ blocks: ListedBlock[] }>(BLOCKS);
  return (
    <Screen
      title="Reusable blocks"
      description="Text and pictures that several pages show. Change a block here, and every page with it changes too. Add one to a page with Insert."
      actions={
        <>
          <button type="button" className="admin-button is-primary" onClick={() => openPath(NEW_BLOCK)}>
            New block
          </button>
          <button type="button" className="admin-button" onClick={() => openPath('/content')}>
            Back to content
          </button>
        </>
      }
    >
      {result ? <Blocks blocks={result.blocks} /> : <Loading error={error} retry={retry} />}
    </Screen>
  );
}

function Blocks({ blocks }: { blocks: ListedBlock[] }) {
  if (!blocks.length) return <p className="content-quiet">No blocks yet.</p>;
  return (
    <ul className="content-rows">
      {blocks.map(({ id, name, updatedAt, usedOn }) => (
        <li key={id}>
          <a href={blockPath(id)} onClick={(event) => follow(event, blockPath(id))}>
            <strong>{name}</strong>
            <span>Block</span>
            <span>{usedOnCount(usedOn.length)}</span>
            <time dateTime={updatedAt}>{formatMoment(updatedAt)}</time>
          </a>
        </li>
      ))}
    </ul>
  );
}

function usedOnCount(count: number) {
  if (!count) return 'Not used yet';
  return count === 1 ? 'Used in 1 place' : `Used in ${count} places`;
}
