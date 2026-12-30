'use client';

import type { NodeViewProps } from '@tiptap/core';
import { paragraphs } from '@/lib/content-document';
import { Frame } from '../content/section-parts';
import { Loading, useLoaded } from '../use-loaded';
import { blockPath, BLOCKS, type SharedBlock } from './block-api';
import './blocks.css';

const EXCERPT = 240;

/** The start of a block, inside the article that shows it. Its text is changed in one place for every page. */
export default function SharedBlockView(props: NodeViewProps) {
  const id = String(props.node.attrs.id);
  const { result, error, retry } = useLoaded<SharedBlock>(`${BLOCKS}/${id}`);
  return (
    <Frame name="Reusable block" props={props}>
      <div className="shared-block" contentEditable={false}>
        {!result && <Loading error={error} retry={retry} />}
        {result && (
          <>
            <p>
              <strong>{result.name}</strong>
            </p>
            <p>{excerptOf(result) || 'It has no text.'}</p>
            {/* A new tab keeps the article open. */}
            <a href={blockPath(id)} target="_blank" rel="noreferrer">
              Edit the block
            </a>
          </>
        )}
      </div>
    </Frame>
  );
}

function excerptOf({ document }: SharedBlock) {
  const text = paragraphs(document);
  return text.length > EXCERPT ? `${text.slice(0, EXCERPT).trimEnd()}…` : text;
}
