import { BLOCK_LIST } from '../blocks/block-api';
import { openNew, openPath, QUICK_POST } from '../content/content-kinds';

type Shortcut = { key: string; name: string; open: () => void };
type ShortcutGroup = { key: string; name: string; shortcuts: Shortcut[] };

const page = (key: string, name: string, path: string): Shortcut => ({ key, name, open: () => openPath(path) });

/** Two keys, one after the other: first the group, then what it leads to. */
export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    key: 'g',
    name: 'Go to',
    shortcuts: [
      page('o', 'Overview', '/'),
      page('p', 'Projects', '/projects'),
      page('c', 'Content', '/content'),
      page('b', 'Reusable blocks', BLOCK_LIST),
      page('j', 'Journey threads', '/threads'),
      page('i', 'Images', '/media'),
      page('m', 'Messages', '/messages'),
      page('n', 'Private notes', '/notes'),
      page('v', 'Page views', '/views'),
      page('h', 'Home page', '/home'),
      page('s', 'System status', '/status'),
    ],
  },
  {
    key: 'n',
    name: 'New',
    shortcuts: [
      page('q', 'Quick post', QUICK_POST),
      { key: 'l', name: 'Dev log', open: () => openNew('devlog') },
      { key: 'p', name: 'Project', open: () => openNew('project') },
      { key: 's', name: 'Story', open: () => openNew('journey') },
      { key: 'n', name: 'News post', open: () => openNew('news') },
      page('t', 'Journey thread', '/threads/new'),
    ],
  },
];

export const findShortcut = (first: string, second: string) =>
  SHORTCUT_GROUPS.find(({ key }) => key === first)?.shortcuts.find(({ key }) => key === second);
