'use client';

import { MenuItem, ToolbarMenu } from '../components/menu';
import { openPath, STATES } from './content-kinds';
import type { SaveState } from './draft-saver';
import type { ItemEditor } from './use-item-editor';

/** What needs an answer before it happens. */
export type Question = 'schedule' | 'template' | 'discard' | 'trash' | 'publish' | 'publish-update';

type Props = { editor: ItemEditor; onAsk: (question: Question) => void; onPublish: (announce: boolean) => void };

/** The bar above the text: where the item stands, and what can be done with it. */
export default function ContentBar({ editor, onAsk, onPublish }: Props) {
  const {
    state,
    save,
    action,
    panel,
    isStored,
    isPublic,
    publicPath,
    home,
    togglePanel,
    preview,
    unpublish,
    duplicate,
  } = editor;
  const isBlocked = action.busy || save.status === 'conflict';
  const publishLabel = state === 'changed' ? 'Publish changes' : 'Publish';
  return (
    <header className="content-bar">
      <button type="button" className="content-back" onClick={() => openPath(home.path)}>
        ← {home.name}
      </button>
      <p className="content-state">
        <strong>{STATES[state]}</strong> <SaveStatus save={save} isStored={isStored} />
        {isPublic && publicPath && (
          <a href={`https://fadialhazim.com${publicPath}`} target="_blank" rel="noreferrer">
            See the page
          </a>
        )}
      </p>
      <div className="content-actions">
        <button
          type="button"
          className="admin-button"
          aria-pressed={panel === 'details'}
          onClick={() => togglePanel('details')}
        >
          Details
        </button>
        <button
          type="button"
          className="admin-button"
          aria-pressed={panel === 'history'}
          disabled={!isStored}
          onClick={() => togglePanel('history')}
        >
          History
        </button>
        <button type="button" className="admin-button" disabled={action.busy || !isStored} onClick={preview}>
          Preview
        </button>
        <ToolbarMenu label="More" title="More actions" className="is-right">
          {(close) => (
            <>
              {state === 'changed' && (
                <MenuItem
                  disabled={isBlocked}
                  onSelect={() => {
                    close();
                    onPublish(true);
                  }}
                >
                  Publish and share as an update
                </MenuItem>
              )}
              {state !== 'live' && (
                <MenuItem
                  disabled={isBlocked}
                  onSelect={() => {
                    close();
                    onAsk('schedule');
                  }}
                >
                  Publish later
                </MenuItem>
              )}
              {isPublic && (
                <MenuItem
                  onSelect={() => {
                    close();
                    void unpublish();
                  }}
                >
                  Unpublish
                </MenuItem>
              )}
              {state === 'changed' && (
                <MenuItem
                  onSelect={() => {
                    close();
                    onAsk('discard');
                  }}
                >
                  Discard changes
                </MenuItem>
              )}
              <MenuItem
                onSelect={() => {
                  close();
                  void duplicate();
                }}
              >
                Duplicate
              </MenuItem>
              <MenuItem
                onSelect={() => {
                  close();
                  onAsk('template');
                }}
              >
                Save as a template
              </MenuItem>
              {isStored && (
                <MenuItem
                  onSelect={() => {
                    close();
                    onAsk('trash');
                  }}
                >
                  Move to trash
                </MenuItem>
              )}
            </>
          )}
        </ToolbarMenu>
        <button
          type="button"
          className="admin-button is-primary"
          disabled={isBlocked || state === 'live'}
          onClick={() => onPublish(false)}
        >
          {action.busy ? 'Working…' : publishLabel}
        </button>
      </div>
    </header>
  );
}

function SaveStatus({ save, isStored }: { save: SaveState; isStored: boolean }) {
  if (save.status === 'failed' || save.status === 'conflict') return <span className="is-problem">Not saved</span>;
  if (save.status !== 'saved') return <span>Saving…</span>;
  return <span>{isStored ? 'All changes saved' : 'Nothing written yet'}</span>;
}
