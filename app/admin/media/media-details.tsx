'use client';

import { useEffect, useRef, useState } from 'react';
import { AdminRequestError } from '../admin-request';
import DeleteButton from '../components/delete-button';
import { TextField } from '../components/field';
import { formatMoment } from '../content/content-kinds';
import { follow } from '../content/item-rows';
import { useUnsavedChanges } from '../unsaved-changes';
import AdjustButton from '../image-tool/adjust-button';
import { useAction } from '../use-action';
import { addMedia, deleteMedia, describeMedia, formatSize, placeOf, type MediaItem, type MediaUse } from './media-api';

const STATES: Record<MediaUse['state'], string> = {
  live: 'On the page',
  draft: 'In the draft',
  history: 'In an earlier version',
};

type Props = {
  item: MediaItem;
  onAdded: (item: MediaItem) => void;
  onChanged: (item: MediaItem) => void;
  onRemoved: () => void;
  onClose: () => void;
};

export default function MediaDetails({ item, onAdded, onChanged, onRemoved, onClose }: Props) {
  const [name, setName] = useState(item.name);
  const [alt, setAlt] = useState(item.alt);
  const action = useAction();
  const dirty = name !== item.name || alt !== item.alt;
  useUnsavedChanges(dirty);

  // On a phone the details stand above the images, which can be out of sight.
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);

  const save = () =>
    void action.run(async () => {
      const saved = await describeMedia(item.id, { name, alt });
      setName(saved.name);
      setAlt(saved.alt);
      onChanged(saved);
      return 'Saved.';
    });
  const isNeeded = item.usedIn.some(({ state }) => state !== 'history');
  const remove = () =>
    void action.run(async () => {
      try {
        await deleteMedia(item.id, item.usedIn.length > 0);
      } catch (reason) {
        // It was put to use after this list was loaded. Show where, so that the owner can decide again.
        if (reason instanceof AdminRequestError && reason.code === 'in_history')
          onChanged({ ...item, usedIn: reason.current as MediaUse[] });
        if (reason instanceof AdminRequestError && reason.code === 'in_use') {
          onChanged({
            ...item,
            usedIn: [...(reason.current as MediaUse[]), ...item.usedIn.filter(({ state }) => state === 'history')],
          });
        }
        throw reason;
      }
      onRemoved();
    });

  return (
    <aside ref={panel} className="media-details" aria-label="Image details">
      <header>
        <h2>Details</h2>
        <button type="button" className="admin-button" onClick={onClose}>
          Close
        </button>
      </header>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.src} alt={item.alt} />
      <p className="content-quiet">
        {[
          item.width && item.height ? `${item.width} × ${item.height} px` : '',
          formatSize(item.bytes),
          `added ${formatMoment(item.createdAt)}`,
        ]
          .filter(Boolean)
          .join(', ')}
      </p>
      <AdjustButton
        src={item.src}
        name={item.name}
        onAdjusted={async (file) => {
          const added = await addMedia(file);
          onAdded(item.alt ? await describeMedia(added.id, { name: added.name, alt: item.alt }) : added);
        }}
      />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <TextField
          label="Name"
          value={name}
          max={200}
          hint="Only you see it."
          onChange={(value) => {
            setName(value);
            action.clear();
          }}
        />
        <TextField
          label="Description for screen readers"
          value={alt}
          max={300}
          hint="Filled in when you choose this image for a page. Pages that already use it keep their own."
          onChange={(value) => {
            setAlt(value);
            action.clear();
          }}
        />
        <button type="submit" className="admin-button is-primary" disabled={!dirty || action.busy}>
          {action.busy ? 'Working…' : 'Save'}
        </button>
      </form>
      {action.error && (
        <p className="admin-save-error" role="alert">
          {action.error}
        </p>
      )}
      <p className="content-quiet" role="status">
        {action.notice}
      </p>
      <section aria-label="Used in">
        <h3>Used in</h3>
        {!item.usedIn.length && <p className="content-quiet">Not used anywhere.</p>}
        <ul>
          {item.usedIn.map((use) => {
            const { name: place, path } = placeOf(use);
            return (
              <li key={`${use.state}-${use.kind}-${use.id}`}>
                {path ? (
                  <a href={path} onClick={(event) => follow(event, path)}>
                    {place}
                  </a>
                ) : (
                  place
                )}
                <small>{STATES[use.state]}</small>
              </li>
            );
          })}
        </ul>
        {isNeeded ? (
          <p className="content-quiet">It can be deleted when no page or draft uses it.</p>
        ) : (
          <DeleteButton
            kind="image"
            title={item.name}
            disabled={action.busy}
            consequence={`is deleted for good.${item.usedIn.length ? ' The earlier versions listed here lose this image.' : ''} This can’t be undone.`}
            onDelete={remove}
          />
        )}
      </section>
    </aside>
  );
}
