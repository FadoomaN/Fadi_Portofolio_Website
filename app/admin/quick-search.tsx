'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Thread } from '@/lib/content';
import { errorMessage } from './admin-request';
import { BLOCK_LIST } from './blocks/block-api';
import { listItems, type ListedItem } from './content/content-api';
import {
  itemPath,
  KIND_NAMES,
  KINDS,
  openNew,
  openPath,
  QUICK_POST,
  STATES,
  TEMPLATE_LIST,
  CALENDAR,
  SITE_MENU_PATH,
} from './content/content-kinds';
import { confirmDiscard } from './unsaved-changes';

type Page = { id: string; label: string };
type Entry = { key: string; name: string; note: string; open: () => void };
type Props = { pages: Page[]; threads: Thread[] };

const SHOWN = 12;

/** A button, and Ctrl+K anywhere in the admin, that leads to any page, item or new draft. */
export default function QuickSearch(props: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'k')
        return;
      event.preventDefault();
      // Another dialog, such as a question about deletion, needs its answer first.
      if (!document.querySelector('dialog[open]')) setOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  return (
    <>
      <button
        type="button"
        className="admin-search-button"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setOpen(true)}
      >
        Search <kbd>Ctrl K</kbd>
      </button>
      {open && <SearchDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function entriesOf({ pages, threads }: Props, items: ListedItem[]): Entry[] {
  return [
    ...pages.map(({ id, label }) => ({
      key: id,
      name: label,
      note: 'Page',
      open: () => openPath(id === 'overview' ? '/' : `/${id}`),
    })),
    { key: 'comment-rules', name: 'Rules for comments', note: 'Page', open: () => openPath('/comments/rules') },
    { key: 'restore', name: 'Restore from a copy', note: 'Page', open: () => openPath('/status/restore') },
    { key: 'activity', name: 'Activity', note: 'Page', open: () => openPath('/status/activity') },
    { key: 'quick-post', name: 'Quick post', note: 'Start writing', open: () => openPath(QUICK_POST) },
    { key: 'site-menu', name: 'Menu of the website', note: 'Page', open: () => openPath(SITE_MENU_PATH) },
    { key: 'calendar', name: 'Calendar', note: 'Page', open: () => openPath(CALENDAR) },
    { key: 'blocks', name: 'Reusable blocks', note: 'Page', open: () => openPath(BLOCK_LIST) },
    { key: 'templates', name: 'Templates', note: 'Page', open: () => openPath(TEMPLATE_LIST) },
    ...KIND_NAMES.map((kind) => ({
      key: `new-${kind}`,
      name: `New ${KINDS[kind].name.toLowerCase()}`,
      note: 'Start writing',
      open: () => openNew(kind),
    })),
    { key: 'new-thread', name: 'New journey thread', note: 'Start writing', open: () => openPath('/threads/new') },
    ...items.map(({ kind, id, title, state }) => ({
      key: id,
      name: title || 'Untitled',
      note: `${KINDS[kind].name}, ${STATES[state].toLowerCase()}`,
      open: () => openPath(itemPath(kind, id)),
    })),
    ...threads.map(({ id, title }) => ({
      key: id,
      name: title,
      note: 'Journey thread',
      open: () => openPath(`/threads/${id}`),
    })),
  ];
}

/** Every word must occur. Names that start with the text come first. */
export function search<Item extends { name: string }>(entries: Item[], text: string) {
  const query = text.trim().toLowerCase();
  if (!query) return entries;
  const words = query.split(/\s+/);
  const found = entries.filter(({ name }) => words.every((word) => name.toLowerCase().includes(word)));
  const startsWith = ({ name }: Item) => name.toLowerCase().startsWith(query);
  return [...found.filter(startsWith), ...found.filter((entry) => !startsWith(entry))];
}

function SearchDialog({ onClose, ...props }: Props & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const listId = useId();
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState(0);
  const [items, setItems] = useState<ListedItem[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    const request = new AbortController();
    listItems('', request.signal).then(
      (result) => setItems(result.items),
      (reason) => {
        if (!request.signal.aborted) setError(errorMessage(reason));
      },
    );
    return () => request.abort();
  }, []);

  const found = search(entriesOf(props, items ?? []), text).slice(0, SHOWN);
  const index = Math.min(chosen, found.length - 1);
  const go = (entry: Entry | undefined) => {
    if (!entry || !confirmDiscard()) return;
    onClose();
    entry.open();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && found.length) {
      event.preventDefault();
      setChosen((index + step + found.length) % found.length);
    }
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      go(found[index]);
    }
  };

  return createPortal(
    <dialog
      ref={dialog}
      className="admin-dialog admin-search"
      aria-label="Search"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current.close();
      }}
    >
      <input
        type="search"
        role="combobox"
        aria-expanded
        aria-controls={listId}
        aria-activedescendant={found.length ? `${listId}-${index}` : undefined}
        aria-label="Search pages and content"
        placeholder="Go to a page, find content or start something new"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setChosen(0);
        }}
        onKeyDown={onKeyDown}
      />
      <ul id={listId} role="listbox" aria-label="Results">
        {found.map((entry, position) => (
          <li
            key={entry.key}
            id={`${listId}-${position}`}
            role="option"
            aria-selected={position === index}
            onPointerMove={() => setChosen(position)}
            onClick={() => go(entry)}
          >
            <strong>{entry.name}</strong> <span>{entry.note}</span>
          </li>
        ))}
      </ul>
      <p role="status">{error || (!items ? 'Loading your content…' : found.length ? '' : 'Nothing found.')}</p>
    </dialog>,
    document.querySelector('.admin-workspace') ?? document.body,
  );
}
