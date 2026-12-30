'use client';

import { Screen, Section } from '../components/screen';
import type { ListedItem } from '../content/content-api';
import { KIND_NAMES, KINDS, openNew, QUICK_POST } from '../content/content-kinds';
import { follow, ItemRows } from '../content/item-rows';
import { Loading, useLoaded } from '../use-loaded';

const SHOWN = 6;

type Summary = {
  changes: ListedItem[];
  recent: ListedItem[];
  comments: { unseen: number; latest: { id: string; author: string; body: string; title: string }[] };
  messages: { unread: number; latest: { id: string; name: string; subject: string }[] };
};

/** What waits for the owner, and shortcuts to start something new. */
export default function Overview() {
  const { result, error, retry } = useLoaded<Summary>('/api/admin/overview');
  return (
    <Screen title="Overview" description="What waits for you, and shortcuts to start something new.">
      <Section title="Start something new">
        <div className="admin-actions is-wide">
          <a className="admin-button is-primary" href={QUICK_POST} onClick={(event) => follow(event, QUICK_POST)}>
            Quick post
          </a>
          {KIND_NAMES.map((kind) => (
            <button key={kind} type="button" className="admin-button" onClick={() => openNew(kind)}>
              {KINDS[kind].name}
            </button>
          ))}
          <a className="admin-button" href="/media" onClick={(event) => follow(event, '/media')}>
            Upload images
          </a>
        </div>
      </Section>
      {result ? <Waiting {...result} /> : <Loading error={error} retry={retry} />}
    </Screen>
  );
}

function Waiting({ changes, recent, comments, messages: { unread, latest } }: Summary) {
  const unchanged = recent.filter(({ state }) => state === 'live');
  return (
    <>
      <Section title="Unfinished" description="Drafts, and public pages with changes that visitors don’t see yet.">
        {!changes.length && <p className="content-quiet">Nothing. Everything you wrote is public.</p>}
        {changes.length > 0 && (
          <div className="is-wide">
            <ItemRows items={changes.slice(0, SHOWN)} />
          </div>
        )}
        {changes.length > SHOWN && (
          <a className="is-wide" href="/content" onClick={(event) => follow(event, '/content')}>
            All {changes.length}
          </a>
        )}
      </Section>
      <Section title="Unread messages">
        {!unread && <p className="content-quiet">None.</p>}
        {unread > 0 && (
          <ul className="admin-plain-list is-wide">
            {latest.map(({ id, subject, name }) => (
              <li key={id}>
                <a href="/messages" onClick={(event) => follow(event, '/messages')}>
                  <strong>{subject}</strong> from {name}
                </a>
              </li>
            ))}
          </ul>
        )}
        {unread > latest.length && (
          <a className="is-wide" href="/messages" onClick={(event) => follow(event, '/messages')}>
            All {unread}
          </a>
        )}
      </Section>
      {comments.unseen > 0 && (
        <Section title="New comments">
          <ul className="admin-plain-list is-wide">
            {comments.latest.map(({ id, author, body, title }) => (
              <li key={id}>
                <a href="/comments" onClick={(event) => follow(event, '/comments')}>
                  <strong>{author}</strong> on {title}: {body.length > 90 ? `${body.slice(0, 90)}…` : body}
                </a>
              </li>
            ))}
          </ul>
          {comments.unseen > comments.latest.length && (
            <a className="is-wide" href="/comments" onClick={(event) => follow(event, '/comments')}>
              All {comments.unseen}
            </a>
          )}
        </Section>
      )}
      {unchanged.length > 0 && (
        <Section title="Edited last">
          <div className="is-wide">
            <ItemRows items={unchanged} />
          </div>
        </Section>
      )}
    </>
  );
}
