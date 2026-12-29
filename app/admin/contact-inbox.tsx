'use client';

import { useEffect, useState } from 'react';
import { adminRequest, errorMessage } from './admin-request';
import DeleteButton from './components/delete-button';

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

export default function ContactInbox() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [selected, setSelected] = useState<Message | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    adminRequest<{ messages: Message[] }>(PATH, 'Messages could not be loaded.', { method: 'GET', signal: controller.signal, expects: 'messages' })
      .then((result) => { setMessages(result.messages); setSelected(result.messages[0] ?? null); })
      .catch((reason) => { if (!controller.signal.aborted) setError(errorMessage(reason)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const removeFromList = (id: string) => {
    // Another message may have been opened while the request ran.
    setMessages((current) => current.filter((item) => item.id !== id));
    setSelected((current) => current?.id === id ? messages.find((item) => item.id !== id) ?? null : current);
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await action(); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); }
  };

  const setStatus = (item: Message, status: 'read' | 'archived') => run(async () => {
    const { message } = await adminRequest<{ message: Message }>(PATH, 'The message was not updated.', { method: 'PATCH', body: { id: item.id, status }, expects: 'message' });
    if (status === 'archived') return removeFromList(item.id);
    setMessages((current) => current.map((value) => value.id === message.id ? message : value));
    setSelected((current) => current?.id === message.id ? message : current);
  });

  const open = (item: Message) => {
    setSelected(item);
    if (item.status === 'new') void setStatus(item, 'read');
  };

  const remove = (item: Message) => {
    void run(async () => {
      await adminRequest(`${PATH}?id=${item.id}`, 'The message was not deleted.', { method: 'DELETE' });
      removeFromList(item.id);
    });
  };

  return (
    <div className="admin-contact-inbox">
      <aside>
        <strong>INBOX / {messages.length}</strong>
        {messages.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`${selected?.id === item.id ? 'is-active ' : ''}${item.status === 'new' ? 'is-new' : ''}`}
            onClick={() => open(item)}
          >
            <span>{item.status === 'new' ? 'NEW' : 'READ'}</span>
            <b>{item.subject}</b>
            <small>{item.name} / {new Date(item.created_at).toLocaleDateString('en-GB')}</small>
          </button>
        ))}
      </aside>
      <section>
        {error && <p role="alert" className="admin-profile-error">{error}</p>}
        {selected && (
          <>
            <header>
              <small>{selected.status.toUpperCase()} / {new Date(selected.created_at).toLocaleString('en-GB')}</small>
              <h3>{selected.subject}</h3>
              <a href={`mailto:${selected.email}`}>{selected.name} &lt;{selected.email}&gt;</a>
            </header>
            <p className="admin-contact-message">{selected.message}</p>
            <div>
              {selected.status === 'new' && <button type="button" disabled={busy} onClick={() => void setStatus(selected, 'read')}>MARK READ</button>}
              <button type="button" disabled={busy} onClick={() => void setStatus(selected, 'archived')}>ARCHIVE</button>
              <DeleteButton kind="message" title={selected.subject} consequence={`from ${selected.name} will be removed. This can’t be undone.`} disabled={busy} onDelete={() => remove(selected)} />
            </div>
          </>
        )}
        {!selected && loading && <p role="status">Loading messages…</p>}
        {!selected && !loading && !error && (
          <div className="admin-inbox-empty">
            <strong>No messages yet</strong>
            <p>New contact submissions will appear here.</p>
          </div>
        )}
      </section>
    </div>
  );
}
