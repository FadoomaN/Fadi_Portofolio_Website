'use client';

import { useState, type KeyboardEvent } from 'react';
import { adminRequest } from '../admin-request';
import { FieldFrame, TextField } from '../components/field';
import { useAction } from '../use-action';

export type Category = { id: string; name: string };

type Props = {
  value: string;
  categories: Category[];
  problem: string;
  onChange: (name: string) => void;
  onAdded: (category: Category) => void;
};

/** Chooses a category, or adds a new one without leaving the thread. */
export default function CategoryField({ value, categories, problem, onChange, onAdded }: Props) {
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
  // The field is inside the form of the thread, which Enter must not submit.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    add();
  };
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
    <div className="admin-field" onKeyDown={onKeyDown}>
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
