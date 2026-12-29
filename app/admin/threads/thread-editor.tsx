'use client';

import { useState, type FormEvent } from 'react';
import type { Thread } from '@/lib/content';
import { AdminRequestError, adminRequest } from '../admin-request';
import DeleteButton from '../components/delete-button';
import { CheckField, FieldFrame, NumberField, TextField } from '../components/field';
import ImageField from '../components/image-field';
import SaveBar from '../components/save-bar';
import { openPath, slugFrom } from '../content/content-kinds';
import { confirmDiscard, useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';
import ThreadStories from './thread-stories';

export type Category = { id: string; name: string };

type Props = {
  /** Absent for a new thread. */
  thread?: Thread;
  nextOrder: number;
  categories: Category[];
  onCategory: (category: Category) => void;
  onSaved: (thread: Thread) => void;
  onDeleted: () => void;
};

const formOf = (thread: Thread | undefined, nextOrder: number) => ({
  title: thread?.title ?? '',
  slug: thread?.slug ?? '',
  description: thread?.description ?? '',
  category: thread?.category ?? '',
  cover: thread?.cover_media_reference ?? '',
  focalX: thread?.cover_position_x ?? 50,
  focalY: thread?.cover_position_y ?? 50,
  featured: thread?.featured ?? false,
  sortOrder: (thread?.sort_order ?? nextOrder) as number | null,
  status: thread?.status ?? 'draft',
});
type Form = ReturnType<typeof formOf>;

const NOTICES = {
  draft: 'Saved. Only you can see this thread.',
  published: 'Saved. Visitors see this version.',
  archived: 'Saved. Visitors can’t see this thread.',
};

export default function ThreadEditor({ thread, nextOrder, categories, onCategory, onSaved, onDeleted }: Props) {
  const [form, setForm] = useState(() => formOf(thread, nextOrder));
  const [dirty, setDirty] = useState(false);
  const [refused, setRefused] = useState<{ field: string; message: string } | null>(null);
  const action = useAction();
  useUnsavedChanges(dirty);

  const change = (changes: Partial<Form>) => {
    setForm((current) => ({ ...current, ...changes }));
    setDirty(true);
    setRefused(null);
    action.clear();
  };
  const changeTitle = (title: string) => {
    // The address follows the title until visitors may have it.
    const followsTitle = (!thread || thread.status === 'draft') && form.slug === slugFrom(form.title);
    change(followsTitle ? { title, slug: slugFrom(title) } : { title });
  };
  const problemOf = (field: string) => (refused?.field === field ? refused.message : '');

  const save = (event: FormEvent) => {
    event.preventDefault();
    void action.run(async () => {
      try {
        const { thread: saved } = await adminRequest<{ thread: Thread }>(
          '/api/admin/threads',
          'Your changes were not saved. They are still here.',
          {
            body: { ...form, id: thread?.id, updatedAt: thread?.updated_at },
            expects: 'thread',
          },
        );
        setForm(formOf(saved, nextOrder));
        setDirty(false);
        onSaved(saved);
        return NOTICES[saved.status];
      } catch (reason) {
        if (reason instanceof AdminRequestError && reason.field)
          setRefused({ field: reason.field, message: reason.message });
        throw reason;
      }
    });
  };
  const remove = () =>
    void action.run(async () => {
      await adminRequest('/api/admin/threads', 'Nothing was deleted.', { method: 'DELETE', body: { id: thread?.id } });
      setDirty(false);
      onDeleted();
    });

  return (
    <div className="thread-editor">
      <header>
        <button
          type="button"
          className="content-back"
          onClick={() => {
            if (confirmDiscard(dirty)) openPath('/threads');
          }}
        >
          ← Journey threads
        </button>
        <h1>{thread?.title ?? 'New thread'}</h1>
        {thread?.status === 'published' && (
          <a href={`/journey/${thread.slug}`} target="_blank" rel="noopener noreferrer">
            View the public page
          </a>
        )}
      </header>
      <form onSubmit={save}>
        <fieldset className="thread-form" disabled={action.busy}>
          <div>
            <TextField label="Title" value={form.title} max={160} problem={problemOf('title')} onChange={changeTitle} />
            <FieldFrame
              label="Description"
              problem={problemOf('description')}
              hint="Shown on the thread’s card and above its stories."
            >
              <textarea
                rows={6}
                maxLength={10000}
                value={form.description}
                onChange={(event) => change({ description: event.target.value })}
              />
            </FieldFrame>
            <TextField
              label="Address"
              value={form.slug}
              max={120}
              problem={problemOf('slug')}
              hint={
                thread && thread.status !== 'draft'
                  ? 'Links that people already have stop working when you change this.'
                  : 'The last part of the page’s web address.'
              }
              onChange={(slug) => change({ slug })}
            />
            <CategoryField
              value={form.category}
              categories={categories}
              problem={problemOf('category')}
              onChange={(category) => change({ category })}
              onAdded={onCategory}
            />
          </div>
          <div>
            <FieldFrame
              label="Visibility"
              hint={form.status === 'published' ? 'Its public stories can be read.' : 'Its stories are hidden as well.'}
            >
              <select
                value={form.status}
                onChange={(event) => change({ status: event.target.value as Form['status'] })}
              >
                <option value="draft">Draft</option>
                <option value="published">Public</option>
                <option value="archived">Archived</option>
              </select>
            </FieldFrame>
            <ImageField
              label="Cover image"
              isDecorative
              shapes={['wide', 'square']}
              problem={problemOf('cover')}
              value={form.cover ? { src: form.cover, alt: '', focalX: form.focalX, focalY: form.focalY } : null}
              onChange={(image) =>
                change({ cover: image?.src ?? '', focalX: image?.focalX ?? 50, focalY: image?.focalY ?? 50 })
              }
            />
            <NumberField
              label="Display order"
              value={form.sortOrder}
              min={-100000}
              max={100000}
              hint="Lower numbers come first."
              problem={problemOf('sortOrder')}
              onChange={(sortOrder) => change({ sortOrder })}
            />
            <CheckField
              label="Show before other threads"
              checked={form.featured}
              onChange={(featured) => change({ featured })}
            />
          </div>
        </fieldset>
        <SaveBar action={action} dirty={dirty} label={thread ? 'Save thread' : 'Create thread'} />
      </form>
      {thread && (
        <ThreadStories threadId={thread.id}>
          {(storyCount) => (
            <section className="thread-delete">
              {storyCount ? (
                <p>
                  To delete this thread, move its stories to the trash first. To hide it with its stories, set its
                  visibility to Archived.
                </p>
              ) : (
                <DeleteButton
                  kind="thread"
                  title={thread.title}
                  disabled={action.busy}
                  consequence="is deleted, with its stories that are in the trash. This can’t be undone."
                  onDelete={remove}
                />
              )}
            </section>
          )}
        </ThreadStories>
      )}
    </div>
  );
}

type CategoryFieldProps = {
  value: string;
  categories: Category[];
  problem: string;
  onChange: (name: string) => void;
  onAdded: (category: Category) => void;
};

function CategoryField({ value, categories, problem, onChange, onAdded }: CategoryFieldProps) {
  const [name, setName] = useState<string | null>(null);
  const action = useAction();
  const add = () =>
    void action.run(async () => {
      const { category } = await adminRequest<{ category: Category }>(
        '/api/admin/categories',
        'The category was not added.',
        { body: { name }, expects: 'category' },
      );
      onAdded(category);
      onChange(category.name);
      setName(null);
    });
  if (name === null) {
    return (
      <div className="admin-field">
        <FieldFrame label="Category" problem={problem}>
          <select value={value} onChange={(event) => onChange(event.target.value)}>
            <option value="">No category</option>
            {value && !categories.some((category) => category.name === value) && <option value={value}>{value}</option>}
            {categories.map((category) => (
              <option key={category.id} value={category.name}>
                {category.name}
              </option>
            ))}
          </select>
        </FieldFrame>
        <button type="button" className="admin-button" onClick={() => setName('')}>
          New category
        </button>
      </div>
    );
  }
  return (
    <div
      className="admin-field"
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
          event.preventDefault();
          add();
        }
      }}
    >
      <TextField label="Name of the new category" value={name} max={60} problem={action.error} onChange={setName} />
      <div className="content-choices">
        <button type="button" className="admin-button" disabled={action.busy || name.trim().length < 2} onClick={add}>
          Add category
        </button>
        <button type="button" className="admin-button" onClick={() => setName(null)}>
          Cancel
        </button>
      </div>
    </div>
  );
}
