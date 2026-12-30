'use client';

import { useState } from 'react';
import { newsDescription } from '@/lib/news';
import { TextField } from '../components/field';
import type { ContentKind, Snapshot } from './content-api';

const TITLE_MAX = 70;
const DESCRIPTION_MAX = 200;

/** Where the page is, as search engines show it above the title. */
const PLACES: Record<ContentKind, string> = {
  journey: 'Journey',
  project: 'Projects',
  devlog: 'Projects',
  news: 'News',
};

/** What a shared link shows when the item has no cover of its own. */
const OTHER_IMAGES: Record<ContentKind, string> = {
  journey: 'The cover of its thread',
  project: 'The website’s own image',
  devlog: 'The cover of its project',
  news: 'The website’s own image',
};

/** A news post without a summary is described by how its text starts. */
function ownDescription(kind: ContentKind, { summary, body }: Snapshot) {
  if (kind !== 'news') return summary;
  return newsDescription({ summary, body: '', document: body });
}

type Props = {
  kind: ContentKind;
  snapshot: Snapshot;
  problemOf: (field: string) => string;
  onChange: (name: 'shareTitle' | 'shareDescription', value: string) => void;
};

/** Other words for search results and shared links, with a preview of both. Few items need them, so they start closed. */
export default function SharingFields({ kind, snapshot, problemOf, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const { cover, fields } = snapshot;
  const written = { title: String(fields.shareTitle ?? ''), description: String(fields.shareDescription ?? '') };
  const problems = { title: problemOf('shareTitle'), description: problemOf('shareDescription') };
  const title = written.title || snapshot.title || 'Untitled';
  const description = written.description || ownDescription(kind, snapshot);
  const hasProblem = Boolean(problems.title || problems.description);

  return (
    <details className="sharing" open={open || hasProblem} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Search and sharing</summary>
      <TextField
        label="Title for search and sharing"
        value={written.title}
        max={TITLE_MAX}
        placeholder={snapshot.title}
        problem={problems.title}
        onChange={(value) => onChange('shareTitle', value)}
      />
      <TextField
        label="Description for search and sharing"
        value={written.description}
        max={DESCRIPTION_MAX}
        placeholder={snapshot.summary}
        hint="Empty fields use the title and the summary."
        problem={problems.description}
        onChange={(value) => onChange('shareDescription', value)}
      />
      <figure>
        <figcaption>In a search result</figcaption>
        <div className="sharing-result">
          <small>fadialhazim.com › {PLACES[kind]}</small>
          <strong>{title}</strong>
          <p>{description || 'The search engine chooses a part of the text.'}</p>
        </div>
      </figure>
      <figure>
        <figcaption>As a shared link</figcaption>
        <div className="sharing-card">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover.src} alt="" style={{ objectPosition: `${cover.focalX}% ${cover.focalY}%` }} />
          ) : (
            <span>{OTHER_IMAGES[kind]}</span>
          )}
          <strong>{title}</strong>
          {description && <p>{description}</p>}
          <small>fadialhazim.com</small>
        </div>
      </figure>
      <small>Search engines and apps can shorten the text and crop the image in their own way.</small>
    </details>
  );
}
