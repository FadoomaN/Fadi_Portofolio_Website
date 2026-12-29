'use client';

import { useState } from 'react';
import { adminRequest } from '../admin-request';
import DeleteButton from '../components/delete-button';
import { FieldFrame } from '../components/field';
import OrderButtons, { moved } from '../components/order-buttons';
import { Screen, Section } from '../components/screen';
import { openPath } from '../content/content-kinds';
import { useAction } from '../use-action';
import { Loading, useLoaded } from '../use-loaded';

type Category = { id: string; name: string; threads: number };
type Listed = { categories: Category[] };
type Props = {
  /** Gives the new list, and the old and new name of a category that was renamed. */
  onChanged: (categories: Category[], renamed?: { from: string; to: string }) => void;
};

const PATH = '/api/admin/categories';

export default function Categories({ onChanged }: Props) {
  const { result, error, retry } = useLoaded<Listed>(PATH);
  return (
    <Screen
      title="Categories"
      description="They sort the threads on the Journey page. Every change is saved at once."
      actions={
        <button type="button" className="admin-button" onClick={() => openPath('/threads')}>
          Back to threads
        </button>
      }
    >
      {result ? <Editor stored={result.categories} onChanged={onChanged} /> : <Loading error={error} retry={retry} />}
    </Screen>
  );
}

function Editor({ stored, onChanged }: Props & { stored: Category[] }) {
  const [categories, setCategories] = useState(stored);
  const [added, setAdded] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const action = useAction();
  const show = (next: Category[], renamed?: { from: string; to: string }) => {
    setCategories(next);
    onChanged(next, renamed);
  };

  const sort = (index: number, direction: -1 | 1) =>
    void action.run(async () => {
      const ids = moved(categories, index, direction).map(({ id }) => id);
      show(
        (
          await adminRequest<Listed>(PATH, 'The order was not saved.', {
            method: 'PUT',
            body: { ids },
            expects: 'categories',
          })
        ).categories,
      );
    });
  const rename = (category: Category) =>
    void action.run(async () => {
      const { categories: next } = await adminRequest<Listed>(PATH, 'The category was not renamed.', {
        method: 'PATCH',
        body: renaming,
        expects: 'categories',
      });
      show(next, { from: category.name, to: next.find(({ id }) => id === category.id)!.name });
      setRenaming(null);
      return 'Renamed, also in its threads.';
    });
  const remove = ({ id }: Category) =>
    void action.run(async () => {
      await adminRequest(PATH, 'The category was not deleted.', { method: 'DELETE', body: { id } });
      show(categories.filter((category) => category.id !== id));
      return 'Deleted.';
    });
  const add = () =>
    void action.run(async () => {
      const { category } = await adminRequest<{ category: Category }>(PATH, 'The category was not added.', {
        body: { name: added },
        expects: 'category',
      });
      show([...categories, { ...category, threads: 0 }]);
      setAdded('');
      return 'Added.';
    });

  return (
    <Section title="All categories" description="A category that threads use can be renamed, but not deleted.">
      {action.error && (
        <p className="content-message is-problem is-wide" role="alert">
          {action.error}
        </p>
      )}
      <p className={action.notice ? 'content-message is-wide' : 'content-message is-empty'} role="status">
        {action.notice}
      </p>
      <ol className="admin-stack is-wide">
        {categories.map((category, index) => (
          <li key={category.id}>
            {renaming?.id === category.id ? (
              <form
                className="admin-inline-form"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  rename(category);
                }}
              >
                <input
                  autoFocus
                  aria-label={`New name for ${category.name}`}
                  maxLength={60}
                  value={renaming.name}
                  onChange={(event) => setRenaming({ ...renaming, name: event.target.value })}
                />
                <button type="submit" className="admin-button is-primary" disabled={action.busy}>
                  Rename
                </button>
                <button type="button" className="admin-button" onClick={() => setRenaming(null)}>
                  Cancel
                </button>
              </form>
            ) : (
              <div className="admin-stack-row">
                <span>
                  <strong>{category.name}</strong>{' '}
                  {category.threads === 1 ? '1 thread' : `${category.threads || 'No'} threads`}
                </span>
                <button
                  type="button"
                  className="admin-button"
                  aria-label={`Rename ${category.name}`}
                  disabled={action.busy}
                  onClick={() => setRenaming({ id: category.id, name: category.name })}
                >
                  Rename
                </button>
                {!category.threads && (
                  <DeleteButton
                    kind="category"
                    title={category.name}
                    consequence="is deleted. No thread uses it."
                    disabled={action.busy}
                    onDelete={() => remove(category)}
                  />
                )}
                <OrderButtons
                  name={category.name}
                  index={index}
                  count={categories.length}
                  onMove={(direction) => sort(index, direction)}
                />
              </div>
            )}
          </li>
        ))}
      </ol>
      <form
        className="admin-inline-form is-wide"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <FieldFrame label="New category">
          <input maxLength={60} value={added} onChange={(event) => setAdded(event.target.value)} />
        </FieldFrame>
        <button type="submit" className="admin-button" disabled={action.busy || !added.trim()}>
          Add
        </button>
      </form>
    </Section>
  );
}
