'use client';

import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { legacyParagraphs } from '@/lib/rich-text';
import { randomUuid } from '@/lib/uuid';
import { AdminRequestError } from '../admin-request';
import { FieldFrame, TextField } from '../components/field';
import ImageField, { type ImageValue } from '../components/image-field';
import { Screen } from '../components/screen';
import { useAction } from '../use-action';
import { itemApi } from './content-api';
import { blankSnapshot, itemPath, openPath, slugFrom } from './content-kinds';

type Post = { id: string; title: string; text: string; photo: ImageValue | null };

const KEY = 'admin-quick-post';
const TEXT_MAX = 5000;

const blank = (): Post => ({ id: randomUuid(), title: '', text: '', photo: null });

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

const toSnapshot = ({ title, text, photo }: Post) => ({
  ...blankSnapshot('news'),
  title,
  slug: slugFrom(title),
  cover: photo,
  body: {
    type: 'doc' as const,
    content: legacyParagraphs(text).map((line) => ({ type: 'paragraph', content: [{ type: 'text', text: line }] })),
  },
});

/** Stores the post as a draft. An earlier attempt may have stored it already, even if its answer never came. */
async function saveDraft(post: Post) {
  const api = itemApi('news', post.id);
  const stored = await api.load().catch((reason) => {
    if (reason instanceof AdminRequestError && reason.status === 404) return { version: 0 };
    throw reason;
  });
  const { version } = await api.saveDraft(toSnapshot(post), stored.version);
  return { api, version };
}

const never = () => () => {};

/** The kept post is on this device, so the server has nothing to show yet. */
export default function QuickPost() {
  const isOnDevice = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return (
    <Screen title="Quick post" description="News in a few lines, with a photo if you like. It becomes public at once.">
      {isOnDevice && <QuickPostForm />}
    </Screen>
  );
}

function QuickPostForm() {
  const [post, setPost] = useState(readKept);
  const [publishedAs, setPublishedAs] = useState('');
  const action = useAction();
  useEffect(() => keep(post), [post]);

  const change = (changes: Partial<Post>) => {
    setPost((current) => ({ ...current, ...changes }));
    setPublishedAs('');
    action.clear();
  };
  const publish = (event: FormEvent) => {
    event.preventDefault();
    void action.run(async () => {
      const { api, version } = await saveDraft(post);
      const { slug } = await api.publish(version, false).catch((reason) => {
        // The address comes from the title, and is not a field here.
        const isTaken = reason instanceof AdminRequestError && reason.field === 'slug';
        throw isTaken ? new Error('Another post has almost the same title, so change this one a little.') : reason;
      });
      setPost(blank());
      setPublishedAs(slug);
    });
  };
  const continueInEditor = () =>
    void action.run(async () => {
      await saveDraft(post);
      keep(blank());
      openPath(itemPath('news', post.id));
    });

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
        <ImageField label="Photo" value={post.photo} shapes={['wide']} onChange={(photo) => change({ photo })} />
      </fieldset>
      <div className="admin-actions">
        <button
          type="submit"
          className="admin-button is-primary"
          disabled={action.busy || !post.title.trim() || !(post.text.trim() || post.photo)}
        >
          {action.busy ? 'Working…' : 'Publish now'}
        </button>
        <button
          type="button"
          className="admin-button"
          disabled={action.busy || !post.title.trim()}
          onClick={continueInEditor}
        >
          Continue in the editor
        </button>
      </div>
      <small>What you write here stays on this device until you publish it.</small>
    </form>
  );
}
