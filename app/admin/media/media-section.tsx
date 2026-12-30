'use client';

import { useState } from 'react';
import '../content/content.css';
import './media.css';
import { confirmDiscard } from '../unsaved-changes';
import MediaBrowser from './media-browser';
import MediaDetails from './media-details';

export default function MediaSection() {
  const [selectedId, setSelectedId] = useState('');
  return (
    <div className="media-section">
      <MediaBrowser
        heading={<h1>Media</h1>}
        selectedId={selectedId}
        onSelect={({ id }) => {
          if (id !== selectedId && confirmDiscard()) setSelectedId(id);
        }}
      >
        {({ items, onAdded, onChanged, onRemoved }) => {
          const item = items.find(({ id }) => id === selectedId);
          return (
            item && (
              <MediaDetails
                key={item.id}
                item={item}
                onAdded={onAdded}
                onChanged={onChanged}
                onRemoved={() => {
                  onRemoved(item.id);
                  setSelectedId('');
                }}
                onClose={() => {
                  if (confirmDiscard()) setSelectedId('');
                }}
              />
            )
          );
        }}
      </MediaBrowser>
    </div>
  );
}
