'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Thread } from '@/lib/content';
import '../content/content.css';
import { openPath } from '../content/content-kinds';
import Categories from './categories';
import type { Category } from './category-field';
import ThreadEditor from './thread-editor';
import ThreadList from './thread-list';

type Props = { path: string[]; initialThreads: Thread[]; initialCategories: Category[] };

/** Shows what the address names: `/threads`, `/threads/new`, `/threads/categories` or `/threads/<id>`. */
export default function ThreadsSection({ path: [view], initialThreads, initialCategories }: Props) {
  const router = useRouter();
  const [threads, setThreads] = useState(initialThreads);
  const [categories, setCategories] = useState(initialCategories);
  /** A thread that was just created keeps its editor when the address changes. */
  const [createdId, setCreatedId] = useState('');
  const thread = threads.find(({ id }) => id === view);

  if (!view) return <ThreadList threads={threads} />;
  if (view === 'categories') {
    return (
      <Categories
        onChanged={(next, renamed) => {
          setCategories(next);
          if (renamed)
            setThreads((all) =>
              all.map((item) => (item.category === renamed.from ? { ...item, category: renamed.to } : item)),
            );
          router.refresh();
        }}
      />
    );
  }
  if (view !== 'new' && !thread) {
    return (
      <div className="admin-unavailable" role="alert">
        <h2>This thread no longer exists</h2>
        <button type="button" className="admin-button" onClick={() => openPath('/threads')}>
          Back to threads
        </button>
      </div>
    );
  }
  return (
    <ThreadEditor
      key={view === createdId ? 'new' : view}
      thread={thread}
      nextOrder={threads.length}
      categories={categories}
      onCategory={(category) => setCategories((all) => [...all, category].sort((a, b) => a.name.localeCompare(b.name)))}
      onSaved={(saved) => {
        setThreads((all) =>
          all.some(({ id }) => id === saved.id)
            ? all.map((item) => (item.id === saved.id ? saved : item))
            : [...all, saved],
        );
        if (!thread) {
          setCreatedId(saved.id);
          window.history.replaceState(null, '', `/threads/${saved.id}`);
        }
        // The other sections read the threads from the server.
        router.refresh();
      }}
      onDeleted={() => {
        setThreads((all) => all.filter(({ id }) => id !== view));
        openPath('/threads');
        router.refresh();
      }}
    />
  );
}
