'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { errorMessage } from '../admin-request';
import { useAction } from '../use-action';
import { addMedia, listMedia, type MediaItem } from './media-api';

const PAGE = 60;

type Props = {
  heading: ReactNode;
  selectedId?: string;
  onSelect: (item: MediaItem) => void;
  /** What to show beside the images, such as the details of one. */
  children?: (library: {
    items: MediaItem[];
    onAdded: (item: MediaItem) => void;
    onChanged: (item: MediaItem) => void;
    onRemoved: (id: string) => void;
  }) => ReactNode;
};

/** The images in the library, with search and upload. The library page and the picker both use it. */
export default function MediaBrowser({ heading, selectedId, onSelect, children }: Props) {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const action = useAction();
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const request = new AbortController();
    listMedia(request.signal).then(
      (result) => {
        setError('');
        setItems(result.items);
      },
      (reason) => {
        if (!request.signal.aborted) setError(errorMessage(reason));
      },
    );
    return () => request.abort();
  }, [attempt]);

  const addItem = (added: MediaItem) => setItems((all) => [added, ...(all ?? [])]);
  const upload = (files: File[]) =>
    void action.run(async () => {
      // A search would hide the new images.
      setSearch('');
      for (const file of files) {
        try {
          addItem(await addMedia(file));
        } catch (reason) {
          throw new Error(files.length > 1 ? `${file.name}: ${errorMessage(reason)}` : errorMessage(reason));
        }
      }
      return files.length > 1 ? `${files.length} images added.` : 'Image added.';
    });

  const query = search.trim().toLowerCase();
  const found = items?.filter(
    ({ name, alt, usedIn }) =>
      !query || [name, alt, ...usedIn.map(({ title }) => title)].some((text) => text.toLowerCase().includes(query)),
  );

  return (
    <div className="media-browser">
      <header>
        {heading}
        <button
          type="button"
          className="admin-button is-primary"
          disabled={action.busy || !items}
          onClick={() => picker.current?.click()}
        >
          {action.busy ? 'Uploading…' : 'Upload images'}
        </button>
        <input
          ref={picker}
          type="file"
          hidden
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif"
          aria-label="Images to upload"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            if (files.length) upload(files);
          }}
        />
      </header>
      <input
        type="search"
        value={search}
        placeholder="Search names, descriptions and pages"
        aria-label="Search images"
        onChange={(event) => {
          setSearch(event.target.value);
          setLimit(PAGE);
          action.clear();
        }}
      />
      {(error || action.error) && (
        <div className="content-message is-problem" role="alert">
          <p>{error || action.error}</p>
          {error && (
            <button type="button" className="admin-button" onClick={() => setAttempt(attempt + 1)}>
              Try again
            </button>
          )}
        </div>
      )}
      <p className="content-quiet" role="status">
        {action.notice ||
          (!found
            ? error
              ? ''
              : 'Loading…'
            : query
              ? `${found.length} found`
              : `${found.length} ${found.length === 1 ? 'image' : 'images'}`)}
      </p>
      <div className="media-columns">
        <ul className="media-grid">
          {found?.slice(0, limit).map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={selectedId === undefined ? undefined : selectedId === item.id}
                onClick={() => onSelect(item)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.src} alt={item.alt} loading="lazy" decoding="async" />
                <span>{item.name || 'Without a name'}</span>
              </button>
            </li>
          ))}
        </ul>
        {items &&
          children?.({
            items,
            onAdded: addItem,
            onChanged: (changed) => setItems((all) => all!.map((item) => (item.id === changed.id ? changed : item))),
            onRemoved: (id) => setItems((all) => all!.filter((item) => item.id !== id)),
          })}
      </div>
      {found && found.length > limit && (
        <button type="button" className="admin-button" onClick={() => setLimit(limit + PAGE)}>
          Show more
        </button>
      )}
    </div>
  );
}
