import { itemPath, KINDS, TEMPLATE_LIST } from '../content/content-kinds';
import { follow } from '../content/item-rows';
import type { BlockUse } from './block-api';

const STATES: Record<BlockUse['state'], string> = {
  public: 'public',
  draft: 'draft',
  trashed: 'in the trash',
};

/** The pages that show a block. It can only be deleted when there are none. */
export default function BlockUses({ uses }: { uses: BlockUse[] }) {
  if (!uses.length)
    return <p className="content-quiet">Nowhere yet. Open a page and choose “Reusable block” under Insert.</p>;
  return (
    <>
      <ul className="admin-plain-list">
        {uses.map((use) => {
          const isTemplate = use.kind === 'template';
          const path = isTemplate ? TEMPLATE_LIST : itemPath(use.kind as Exclude<typeof use.kind, 'template'>, use.id);
          return (
            <li key={`${use.kind}-${use.id}`}>
              <a href={path} onClick={(event) => follow(event, path)}>
                {use.title || 'Untitled'}
              </a>
              ,{' '}
              {isTemplate
                ? 'template'
                : `${KINDS[use.kind as keyof typeof KINDS].name.toLowerCase()}, ${STATES[use.state]}`}
            </li>
          );
        })}
      </ul>
      <p className="content-quiet">Remove it from these before you delete it.</p>
    </>
  );
}
