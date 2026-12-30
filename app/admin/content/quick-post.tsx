'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { legacyParagraphs } from '@/lib/rich-text';
import { randomUuid } from '@/lib/uuid';
import { AdminRequestError } from '../admin-request';
import { FieldFrame, TextField } from '../components/field';
import ImageField, { type ImageValue } from '../components/image-field';
import { Screen } from '../components/screen';
import { useAction } from '../use-action';
import { itemApi } from './content-api';
import { blankSnapshot, itemPath, openPath, slugFrom } from './content-kinds';

type Post = {
  id: string;
  title: string;
  text: string;
  photo: ImageValue | null;
  /** The server may have it under this ID already, even if its answer never came. */
  wasSent: boolean;
};

const KEY = 'admin-quick-post';
const TEXT_MAX = 5000;

const blank = (): Post => ({ id: randomUuid(), title: '', text: '', photo: null, wasSent: false });

/** A phone can close the browser while its camera is open, so an unfinished post stays on the device. */
function readKept(): Post {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Post | null;
    return kept ?? blank();
  } catch {
    return blank();
  }
}
function keep(post: Post) {
  try {
    if (post.title || post.text || post.photo) localStorage.setItem(KEY, JSON.stringify(post));
    else localStorage.removeItem(KEY);
  } catch {}
}

/** A title without Latin letters or numbers gives no address, so the date does. */
const addressOf = ({ id, title }: Post) =>
  slugFrom(title) || `${new Date().toLocaleDateString('en-CA')}-${id.slice(0, 4)}`;

const toSnapshot = (post: Post) => ({
  ...blankSnapshot('news'),
  title: post.title,
  slug: addressOf(post),
  cover: post.photo,
  body: {
    type: 'doc' as const,
    content: legacyParagraphs(post.text).map((line) => ({
      type: 'paragraph',
      content: [{ type: 'text', text: line }],
    })),
  },
});

async function findVersion(id: string) {
  try {
    return (await itemApi('news', id).load()).version;
  } catch (reason) {
    if (reason instanceof AdminRequestError && reason.status === 404) return 0;
    throw reason;
  }
}

/** Settles when the last post has reached the server, also when its page was left in the meantime. */
let sending: Promise<unknown> = Promise.resolve();

export default function QuickPost() {
  const [isReady, setReady] = useState(false);
  useEffect(() => {
    let isOpen = true;
    void sending.then(() => {
      if (isOpen) setReady(true);
    });
    return () => {
      isOpen = false;
    };
  }, []);
  return (
    <Screen title="Quick post" description="News in a few lines, with a photo if you like. It becomes public at once.">
      {isReady ? (
        <QuickPostForm />
      ) : (
        <p className="content-quiet" role="status">
          Loading…
        </p>
      )}
    </Screen>
  );
}

function QuickPostForm() {
  const [post, setPost] = useState(readKept);
  const [publishedAs, setPublishedAs] = useState('');
  const [isUploading, setUploading] = useState(false);
  const action = useAction();
  useEffect(() => keep(post), [post]);

  const change = (changes: Partial<Post>) => {
    setPost((current) => ({ ...current, ...changes }));
    setPublishedAs('');
    action.clear();
  };
  const send = (task: () => Promise<void>) => {
    sending = action.run(task);
  };
  /** Stores the post as a draft. When another tab used this ID for its own post, this one gets a new ID. */
  const store = async () => {
    const storedVersion = await findVersion(post.id);
    const isTaken = storedVersion > 0 && !post.wasSent;
    const sent = { ...post, id: isTaken ? randomUuid() : post.id, wasSent: true };
    keep(sent);
    setPost(sent);
    const api = itemApi('news', sent.id);
    const { version } = await api.saveDraft(toSnapshot(sent), isTaken ? 0 : storedVersion);
    return { id: sent.id, api, version };
  };
  const publish = (event: FormEvent) => {
    event.preventDefault();
    send(async () => {
      const { api, version } = await store();
      const { slug } = await api.publish(version, false).catch((reason) => {
        // The address comes from the title, and is not a field here.
        const isTaken = reason instanceof AdminRequestError && reason.field === 'slug';
        throw isTaken ? new Error('Another post has almost the same title, so change this one a little.') : reason;
      });
      const next = blank();
      keep(next);
      setPost(next);
      setPublishedAs(slug);
    });
  };
  const continueInEditor = () =>
    send(async () => {
      const { id } = await store();
      keep(blank());
      openPath(itemPath('news', id));
    });
  const isBlocked = action.busy || isUploading || !post.title.trim();

  return (
    <form className="quick-post" onSubmit={publish}>
      {publishedAs && (
        <p className="admin-save-notice" role="status">
          Published.{' '}
          <a href={`https://fadialhazim.com/news/${publishedAs}`} target="_blank" rel="noreferrer">
            See it on the website
          </a>
        </p>
      )}
      {action.error && (
        <p className="admin-save-error" role="alert">
          {action.error}
        </p>
      )}
      <fieldset disabled={action.busy}>
        <TextField label="Title" value={post.title} max={160} onChange={(title) => change({ title })} />
        <FieldFrame label="Text">
          <textarea
            rows={6}
            maxLength={TEXT_MAX}
            value={post.text}
            onChange={(event) => change({ text: event.target.value })}
          />
        </FieldFrame>
        <ImageField
          label="Photo"
          value={post.photo}
          shapes={['wide']}
          onUploading={setUploading}
          onChange={(photo) => change({ photo })}
        />
      </fieldset>
      <div className="admin-actions">
        <button
          type="submit"
          className="admin-button is-primary"
          disabled={isBlocked || !(post.text.trim() || post.photo)}
        >
          {action.busy ? 'Working…' : 'Publish now'}
        </button>
        <button type="button" className="admin-button" disabled={isBlocked} onClick={continueInEditor}>
          Continue in the editor
        </button>
      </div>
      <small>What you write here stays on this device until you publish it.</small>
    </form>
  );
}
