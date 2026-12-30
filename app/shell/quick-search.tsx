'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import Dialog, { DialogClose } from '@/app/components/dialog';
import Icon from '@/app/components/icons';
import { switchTheme } from '@/app/theme';
import { findEntries } from '@/lib/find-entries';
import type { SitePage } from '@/lib/menu';
import type { SearchEntry } from '@/lib/search-entries';
import { leavePage } from './page-change';
import styles from './quick-search.module.css';
import headerStyles from './site-header.module.css';

type Choice = { title: string; kind: string; path?: string; run?: () => void };

const MAX_SHOWN = 40;
const ACTIONS: Choice[] = [{ title: 'Switch between light and dark', kind: 'Appearance', run: switchTheme }];

/** The button in the header, and the search that it and Ctrl K open. */
export default function QuickSearch({ pages, onOpen }: { pages: SitePage[]; onOpen: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const isApple = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );

  const open = () => {
    onOpen();
    setIsOpen(true);
  };

  useEffect(() => {
    const toggleWithKeys = (event: globalThis.KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      setIsOpen((wasOpen) => !wasOpen);
    };
    document.addEventListener('keydown', toggleWithKeys);
    return () => document.removeEventListener('keydown', toggleWithKeys);
  }, []);

  return (
    <>
      <button
        className={`${headerStyles.tool} ${styles.button}`}
        type="button"
        aria-label="Search"
        aria-keyshortcuts="Control+k Meta+k"
        onClick={open}
      >
        <Icon name="terminal" />
        <kbd>{isApple ? '⌘ K' : 'Ctrl K'}</kbd>
      </button>
      <Dialog className={styles.dialog} isOpen={isOpen} onClose={() => setIsOpen(false)} name="Search">
        <Search pages={pages} onClose={() => setIsOpen(false)} />
      </Dialog>
    </>
  );
}

function Search({ pages, onClose }: { pages: SitePage[]; onClose: () => void }) {
  const router = useRouter();
  const [typed, setTyped] = useState('');
  const [marked, setMarked] = useState(0);
  const { entries, problem } = useSearchEntries();
  const pageChoices: Choice[] = pages.map(({ href, label }) => ({ title: label, kind: 'Page', path: href }));
  const choices = findEntries([...pageChoices, ...entries, ...ACTIONS], typed).slice(0, MAX_SHOWN);

  const choose = (choice: Choice) => {
    onClose();
    choice.run?.();
    if (!choice.path) return;
    leavePage(choice.path);
    router.push(choice.path);
  };

  const followKeys = (event: KeyboardEvent) => {
    if (!choices.length) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      choose(choices[marked]);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setMarked((marked + 1) % choices.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setMarked((marked + choices.length - 1) % choices.length);
    }
  };

  return (
    <>
      <div className={styles.field}>
        <Icon name="terminal" />
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-label="Search the site"
          aria-expanded="true"
          aria-controls="search-results"
          aria-activedescendant={choices.length ? `search-result-${marked}` : undefined}
          autoComplete="off"
          placeholder="Find a page, project or story…"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setMarked(0);
          }}
          onKeyDown={followKeys}
        />
        <DialogClose onClose={onClose} />
      </div>
      <ul className={styles.results} id="search-results" role="listbox" aria-label="Results">
        {choices.map((choice, index) => (
          <Result
            key={`${choice.kind}-${choice.path ?? choice.title}`}
            choice={choice}
            index={index}
            isMarked={index === marked}
            onMark={() => setMarked(index)}
            onChoose={() => choose(choice)}
          />
        ))}
      </ul>
      <p className={styles.message} role="status">
        {!choices.length && 'No matches. Try another word.'}
        {problem}
      </p>
      <div className={styles.hints} aria-hidden="true">
        <span>
          <kbd>Enter</kbd> Open
        </span>
        <span>
          <kbd>Esc</kbd> Close
        </span>
      </div>
    </>
  );
}

type ResultProps = {
  choice: Choice;
  index: number;
  isMarked: boolean;
  onMark: () => void;
  onChoose: () => void;
};

function Result({ choice, index, isMarked, onMark, onChoose }: ResultProps) {
  const row = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (isMarked) row.current?.scrollIntoView({ block: 'nearest' });
  }, [isMarked]);

  return (
    <li
      ref={row}
      id={`search-result-${index}`}
      role="option"
      aria-selected={isMarked}
      onPointerMove={isMarked ? undefined : onMark}
      onClick={onChoose}
    >
      <span>{choice.title}</span>
      <small>{choice.kind}</small>
    </li>
  );
}

/** The pages are known at once. Projects, stories and news arrive a moment later. */
function useSearchEntries() {
  const [entries, setEntries] = useState<SearchEntry[]>([]);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    const request = new AbortController();
    fetch('/api/search', { signal: request.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('The search did not answer.');
        setEntries((await response.json()).entries);
      })
      .catch(() => {
        if (!request.signal.aborted) setProblem('Only the pages are listed, because the rest could not be loaded.');
      });
    return () => request.abort();
  }, []);

  return { entries, problem };
}
