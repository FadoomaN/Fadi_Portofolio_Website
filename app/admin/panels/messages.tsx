'use client';

import { useEffect, useRef, useState } from 'react';
import { adminRequest, errorMessage } from '../admin-request';
import DeleteButton from '../components/delete-button';
import { Screen, Split, SplitEntry } from '../components/screen';
import Tabs from '../components/tabs';
import { formatMoment } from '../content/content-kinds';

type Message = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'archived';
  created_at: string;
  read_at: string | null;
};

const PATH = '/api/admin/contact-messages';

const BOXES = [
  ['inbox', 'Inbox'],
  ['archived', 'Archive'],
] as const;
type Box = (typeof BOXES)[number][0];

const listMessages = (box: Box, query: string, signal: AbortSignal) =>
  adminRequest<{ messages: Message[] }>(
    `${PATH}?${new URLSearchParams({ state: box, q: query })}`,
    'Messages could not be loaded.',
    { method: 'GET', signal, expects: 'messages' },
  );

export default function MessagesPanel() {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [box, setBox] = useState<Box>('inbox');
  const shownBox = useRef(box);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    // Waits for a pause in the typing.
    const wait = setTimeout(
      () => {
        listMessages(box, search.trim(), request.signal).then(
          (result) => {
            if (!request.signal.aborted) {
              setError('');
              setMessages(result.messages);
            }
          },
          (reason) => {
            if (!request.signal.aborted) setError(errorMessage(reason));
          },
        );
      },
      search ? 250 : 0,
    );
    return () => {
      clearTimeout(wait);
      request.abort();
    };
  }, [attempt, box, search]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  };
  /** An answer can come after the other tab was chosen. Then it belongs to a list that is no longer shown. */
  const updateList = (update: (all: Message[]) => Message[]) => {
    if (shownBox.current === box) setMessages((all) => all && update(all));
  };
  const drop = (id: string) => updateList((all) => all.filter((message) => message.id !== id));
  const setStatus = (id: string, status: Message['status']) =>
    run(async () => {
      const { message } = await adminRequest<{ message: Message }>(PATH, 'The message was not updated.', {
        method: 'PATCH',
        body: { id, status },
        expects: 'message',
      });
      if ((status === 'archived') !== (box === 'archived')) drop(id);
      else updateList((all) => all.map((item) => (item.id === id ? message : item)));
    });
  const remove = (id: string) =>
    run(async () => {
      await adminRequest(`${PATH}?id=${id}`, 'The message was not deleted.', { method: 'DELETE' });
      drop(id);
    });
  const open = ({ id, status }: Message) => {
    setSelectedId(id);
    if (status === 'new') void setStatus(id, 'read');
  };

  const choose = (next: Box) => {
    if (next !== box) {
      setBox(next);
      shownBox.current = next;
      setMessages(null);
      setSelectedId('');
    }
  };

  const selected = messages?.find(({ id }) => id === selectedId);
  const unread = messages?.filter(({ status }) => status === 'new').length ?? 0;

  return (
    <Screen
      title="Messages"
      description={unread ? `${unread} unread.` : 'What visitors send through the contact form.'}
    >
      <div className="content-filters">
        <Tabs label="Which messages" tabs={BOXES} chosen={box} onChoose={choose} />
        <input
          type="search"
          value={search}
          placeholder="Search messages"
          aria-label="Search messages"
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {error && (
        <div className="content-message is-problem" role="alert">
          <p>{error}</p>
          {!messages && (
            <button type="button" className="admin-button" onClick={() => setAttempt(attempt + 1)}>
              Try again
            </button>
          )}
        </div>
      )}
      {!messages && !error && (
        <p className="content-quiet" role="status">
          Loading…
        </p>
      )}
      {messages?.length === 0 && (
        <p className="content-quiet">
          {search.trim()
            ? `Nothing found for “${search.trim()}”.`
            : box === 'archived'
              ? 'The archive is empty.'
              : 'No messages. New ones appear here.'}
        </p>
      )}
      {messages && messages.length > 0 && (
        <Split
          listLabel="Messages"
          list={messages.map((message) => (
            <SplitEntry
              key={message.id}
              title={message.subject}
              detail={message.name}
              isNew={message.status === 'new'}
              isCurrent={message.id === selectedId}
              note={`${message.status === 'new' ? 'Unread, ' : ''}${formatMoment(message.created_at)}`}
              onOpen={() => open(message)}
            />
          ))}
        >
          {!selected && <p className="content-quiet">Choose a message to read it.</p>}
          {selected && (
            <article className="admin-message" aria-label={selected.subject}>
              <h2>{selected.subject}</h2>
              <p className="content-quiet">
                {selected.name}, <a href={`mailto:${encodeURIComponent(selected.email)}`}>{selected.email}</a>,{' '}
                {formatMoment(selected.created_at)}
              </p>
              <p className="admin-message-text">{selected.message}</p>
              <div className="admin-actions">
                <a
                  className="admin-button is-primary"
                  href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(`Re: ${selected.subject}`)}`}
                >
                  Reply by email
                </a>
                {box === 'inbox' && (
                  <button
                    type="button"
                    className="admin-button"
                    disabled={busy}
                    onClick={() => {
                      setSelectedId('');
                      void setStatus(selected.id, 'new');
                    }}
                  >
                    Mark as unread
                  </button>
                )}
                {box === 'inbox' ? (
                  <button
                    type="button"
                    className="admin-button"
                    disabled={busy}
                    onClick={() => void setStatus(selected.id, 'archived')}
                  >
                    Archive
                  </button>
                ) : (
                  <button
                    type="button"
                    className="admin-button"
                    disabled={busy}
                    onClick={() => void setStatus(selected.id, 'read')}
                  >
                    Move to the inbox
                  </button>
                )}
                <DeleteButton
                  kind="message"
                  title={selected.subject}
                  consequence={`from ${selected.name} is deleted. This can’t be undone.`}
                  disabled={busy}
                  onDelete={() => void remove(selected.id)}
                />
              </div>
            </article>
          )}
        </Split>
      )}
    </Screen>
  );
}
