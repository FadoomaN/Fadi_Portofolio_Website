'use client';

import { useEffect, useState } from 'react';
import { errorMessage } from '../admin-request';
import { Screen, Section } from '../components/screen';
import { listItems, type ListedItem } from '../content/content-api';
import { KIND_NAMES, KINDS, openNew } from '../content/content-kinds';
import { follow, ItemRows } from '../content/content-list';
import { listMessages, type Message } from './messages';

const SHOWN = 6;

/** What waits for the owner, and shortcuts to start something new. */
export default function Overview() {
  const [items, setItems] = useState<ListedItem[] | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    const request = new AbortController();
    const fail = (reason: unknown) => { if (!request.signal.aborted) setErrors((all) => [...all, errorMessage(reason)]); };
    listItems('', request.signal).then((result) => setItems(result.items), fail);
    listMessages(request.signal).then((result) => setMessages(result.messages), fail);
    return () => request.abort();
  }, []);

  const unfinished = items?.filter(({ state }) => state === 'draft' || state === 'changed');
  const recent = items?.filter(({ state }) => state === 'live').slice(0, SHOWN);
  const unread = messages?.filter(({ status }) => status === 'new');

  return (
    <Screen title="Overview" description="What waits for you, and shortcuts to start something new.">
      {errors.map((error) => <p key={error} className="content-message is-problem" role="alert">{error}</p>)}
      <Section title="Start something new">
        <div className="admin-actions is-wide">
          {KIND_NAMES.map((kind) => <button key={kind} type="button" className="admin-button" onClick={() => openNew(kind)}>{KINDS[kind].name}</button>)}
          <a className="admin-button" href="/media" onClick={(event) => follow(event, '/media')}>Upload images</a>
        </div>
      </Section>
      <Section title="Unfinished" description="Drafts, and public pages with changes that visitors don’t see yet.">
        {!unfinished && !errors.length && <p className="content-quiet" role="status">Loading…</p>}
        {unfinished?.length === 0 && <p className="content-quiet">Nothing. Everything you wrote is public.</p>}
        {unfinished && unfinished.length > 0 && <div className="is-wide"><ItemRows items={unfinished.slice(0, SHOWN)} /></div>}
        {unfinished && unfinished.length > SHOWN && <a className="is-wide" href="/content" onClick={(event) => follow(event, '/content')}>All content</a>}
      </Section>
      <Section title="Unread messages">
        {unread?.length === 0 && <p className="content-quiet">None.</p>}
        {unread && unread.length > 0 && (
          <ul className="admin-plain-list is-wide">
            {unread.slice(0, SHOWN).map(({ id, subject, name }) => (
              <li key={id}><a href="/messages" onClick={(event) => follow(event, '/messages')}><strong>{subject}</strong> from {name}</a></li>
            ))}
          </ul>
        )}
      </Section>
      {recent && recent.length > 0 && <Section title="Edited last"><div className="is-wide"><ItemRows items={recent} /></div></Section>}
    </Screen>
  );
}
