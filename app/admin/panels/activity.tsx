'use client';

import { useState } from 'react';
import { adminRequest } from '../admin-request';
import { Screen } from '../components/screen';
import { formatMoment, isKind, itemPath, KINDS, openPath } from '../content/content-kinds';
import { follow } from '../content/item-rows';
import { useAction } from '../use-action';
import { Loading, useLoaded } from '../use-loaded';

type Activity = { id: number; at: string; action: string; kind: string; itemId: string | null; title: string };
type Page = { activity: Activity[]; next: string | null };

const PATH = '/api/admin/activity';

const ACTIONS: Record<string, string> = {
  created: 'Created',
  changed: 'Changed',
  published: 'Published',
  unpublished: 'Made private',
  trashed: 'Moved to the trash',
  recovered: 'Took out of the trash',
  deleted: 'Deleted',
};

/** Everything that is not an item in the content list, and where it is edited. */
const PLACES: Record<string, { name: string; path: string }> = {
  thread: { name: 'Journey thread', path: '/threads' },
  category: { name: 'Category', path: '/threads/categories' },
  career: { name: 'Career entry', path: '/career' },
  media: { name: 'Image', path: '/media' },
  block: { name: 'Reusable block', path: '/content/blocks' },
  template: { name: 'Template', path: '/content/templates' },
  settings: { name: 'Settings', path: '/website' },
  profile: { name: 'Profile', path: '/profile' },
  about: { name: 'About', path: '/about' },
  contact: { name: 'Contact', path: '/contact' },
  footer: { name: 'Footer', path: '/contact' },
  notifications: { name: 'Notifications', path: '/notifications' },
  newsletter: { name: 'Letter', path: '/newsletter' },
  'newsletter-settings': { name: 'How often news goes out', path: '/newsletter/readers' },
  'comment-rules': { name: 'Rules for comments', path: '/comments/rules' },
};
const SETTINGS: Record<string, { name: string; path: string }> = {
  home: { name: 'Home page', path: '/home' },
  site: { name: 'Website and logo', path: '/website' },
  pages: { name: 'Page texts', path: '/texts' },
  menu: { name: 'Menu', path: '/texts/menu' },
};

function placeOf({ kind, itemId, title, action }: Activity) {
  if (kind === 'settings' && SETTINGS[title]) return { ...SETTINGS[title], title: '' };
  if (!isKind(kind)) return { ...(PLACES[kind] ?? { name: kind, path: '' }), title };
  return { name: KINDS[kind].name, title, path: itemId && action !== 'deleted' ? itemPath(kind, itemId) : '' };
}

export default function ActivityPanel() {
  const { result, error, retry } = useLoaded<Page>(PATH);
  return (
    <Screen
      title="Activity"
      description="What was changed, published and deleted during the last year. Nobody can change this list."
      actions={
        <button type="button" className="admin-button" onClick={() => openPath('/status')}>
          Back to system status
        </button>
      }
    >
      {result ? <ActivityList first={result} /> : <Loading error={error} retry={retry} />}
    </Screen>
  );
}

function ActivityList({ first }: { first: Page }) {
  const [{ activity, next }, setPage] = useState(first);
  const action = useAction();
  const loadOlder = () =>
    void action.run(async () => {
      const older = await adminRequest<Page>(`${PATH}?before=${next}`, 'The list could not be loaded.', {
        method: 'GET',
        expects: 'activity',
      });
      setPage({ activity: [...activity, ...older.activity], next: older.next });
    });

  return (
    <>
      {!activity.length && <p className="content-quiet">Nothing yet.</p>}
      <ul className="admin-plain-list admin-activity">
        {activity.map((entry) => (
          <ActivityRow key={entry.id} entry={entry} />
        ))}
      </ul>
      {action.error && (
        <p className="admin-save-error" role="alert">
          {action.error}
        </p>
      )}
      {next && (
        <button type="button" className="admin-button" disabled={action.busy} onClick={loadOlder}>
          Show older
        </button>
      )}
    </>
  );
}

function ActivityRow({ entry }: { entry: Activity }) {
  const { name, title, path } = placeOf(entry);
  const label = title || name;
  return (
    <li>
      <span>
        {ACTIONS[entry.action] ?? entry.action}{' '}
        {path ? (
          <a href={path} onClick={(event) => follow(event, path)}>
            <strong>{label}</strong>
          </a>
        ) : (
          <strong>{label}</strong>
        )}
        {title && `, ${name.toLowerCase()}`}
      </span>{' '}
      <time dateTime={entry.at}>{formatMoment(entry.at)}</time>
    </li>
  );
}
