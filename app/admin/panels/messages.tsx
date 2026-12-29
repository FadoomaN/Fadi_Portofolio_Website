'use client';

import { useEffect, useState } from 'react';
import { adminRequest, errorMessage } from '../admin-request';
import DeleteButton from '../components/delete-button';
import { Screen, Split, SplitEntry } from '../components/screen';
import { formatMoment } from '../content/content-kinds';

export type Message = {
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

export const listMessages = (signal: AbortSignal) =>
  adminRequest<{ messages: Message[] }>(PATH, 'Messages could not be loaded.', {
    method: 'GET',
    signal,
    expects: 'messages',
  });

export default function MessagesPanel() {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    listMessages(request.signal).then(
      (result) => {
        setError('');
        setMessages(result.messages);
      },
      (reason) => {
        if (!request.signal.aborted) setError(errorMessage(reason));
      },
    );
    return () => request.abort();
  }, [attempt]);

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
  const drop = (id: string) => setMessages((all) => all!.filter((message) => message.id !== id));
  const setStatus = (id: string, status: 'read' | 'archived') =>
    run(async () => {
      const { message } = await adminRequest<{ message: Message }>(PATH, 'The message was not updated.', {
        method: 'PATCH',
        body: { id, status },
        expects: 'message',
      });
      if (status === 'archived') drop(id);
      else setMessages((all) => all!.map((item) => (item.id === id ? message : item)));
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

  const selected = messages?.find(({ id }) => id === selectedId);
  const unread = messages?.filter(({ status }) => status === 'new').length ?? 0;

  return (
    <Screen
      title="Messages"
      description={unread ? `${unread} unread.` : 'What visitors send through the contact form.'}
    >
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
      {messages?.length === 0 && <p className="content-quiet">No messages. New ones appear here.</p>}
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
                <button
                  type="button"
                  className="admin-button"
                  disabled={busy}
                  onClick={() => void setStatus(selected.id, 'archived')}
                >
                  Archive
                </button>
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
