'use client';

import { useEffect, useState } from 'react';
import type { Thread } from '@/lib/content';
import { errorMessage, uploadMedia } from '../admin-request';
import { FieldFrame, NumberField, TextField } from '../components/field';
import MediaPositionEditor from '../media-position-editor';
import { listItems, type ContentKind, type ListedItem, type Snapshot } from './content-api';

type Props = {
  kind: ContentKind;
  snapshot: Snapshot;
  /** The field that the server refused, with the reason. */
  problem: { field: string; message: string } | null;
  /** The journey threads that a story can belong to. */
  threads: Thread[];
  /** A dev log or story stays where it was published first. */
  isPlaced: boolean;
  onChange: (changes: Partial<Snapshot>) => void;
};

export default function ContentDetails({ kind, snapshot, problem, threads, isPlaced, onChange }: Props) {
  const { fields } = snapshot;
  const setField = (name: string, value: unknown) => onChange({ fields: { ...fields, [name]: value } });
  const problemOf = (name: string) => (problem?.field === name ? problem.message : '');
  const text = (label: string, name: string, options: { type?: string; max?: number; hint?: string } = {}) => (
    <TextField label={label} value={String(fields[name] ?? '')} problem={problemOf(name)} onChange={(value) => setField(name, value)} {...options} />
  );

  return (
    <div className="content-details">
      {kind === 'devlog' && <ProjectField value={String(fields.projectId ?? '')} isPlaced={isPlaced} problem={problemOf('projectId')} onChange={(value) => setField('projectId', value)} />}
      {kind === 'journey' && (
        <ParentField
          name="thread" value={String(fields.threadId ?? '')} options={threads} isPlaced={isPlaced} problem={problemOf('threadId')}
          hint={threads.some(({ id, status }) => id === fields.threadId && status !== 'published') ? 'This thread is not public, so visitors can’t see its stories yet.' : undefined}
          onChange={(value) => setField('threadId', value)}
        />
      )}
      <TextField label="Address" value={snapshot.slug} max={120} hint="The last part of the page’s web address." problem={problemOf('slug')} onChange={(slug) => onChange({ slug })} />
      <FieldFrame label="Summary" problem={problemOf('summary') || problemOf('description')} hint={kind === 'news' ? 'Shown on the home page. The start of the text is used when this is empty.' : undefined}>
        <textarea rows={4} maxLength={1000} value={snapshot.summary} onChange={(event) => onChange({ summary: event.target.value })} />
      </FieldFrame>
      {kind !== 'devlog' && <CoverField cover={snapshot.cover} problem={problemOf('cover')} onChange={(cover) => onChange({ cover })} />}
      {kind === 'journey' && <>
        {text('Date', 'publishedOn', { type: 'date' })}
        <NumberField label="Display order" value={fields.sortOrder} min={-100000} max={100000} hint="Lower numbers come first." problem={problemOf('sortOrder')} onChange={(value) => setField('sortOrder', value)} />
        <label className="admin-check"><input type="checkbox" checked={fields.commentsEnabled !== false} onChange={(event) => setField('commentsEnabled', event.target.checked)} />Allow comments</label>
      </>}
      {kind === 'devlog' && <>
        {text('Date', 'entryDate', { type: 'date' })}
        {text('Version', 'version', { max: 80 })}
        {text('Tag', 'tag', { max: 80 })}
        {text('GitHub link', 'githubUrl', { type: 'url' })}
      </>}
      {kind === 'project' && <>
        {text('Domain', 'domain', { max: 80, hint: 'Such as Embedded systems.' })}
        {text('Version', 'version', { max: 80 })}
        {text('Started', 'startedOn', { type: 'date' })}
        <TagsField value={fields.tags} problem={problemOf('tags')} onChange={(tags) => setField('tags', tags)} />
        <NumberField label="Progress in percent" value={fields.progress} min={0} max={100} hint="Leave empty to hide it." problem={problemOf('progress')} onChange={(value) => setField('progress', value)} />
        {text('Repository', 'repository', { max: 200, hint: 'Written as owner/repository.' })}
        {text('Live site', 'liveUrl', { type: 'url' })}
        {text('License', 'license', { max: 80 })}
        {text('Current milestone', 'milestone', { max: 180 })}
        {text('Team', 'team', { max: 180 })}
        <label className="admin-check"><input type="checkbox" checked={fields.featured === true} onChange={(event) => setField('featured', event.target.checked)} />Show before other projects</label>
      </>}
    </div>
  );
}

/** Keeps the text as typed, because a comma at the end is not a technology yet. */
function TagsField({ value, problem, onChange }: { value: unknown; problem: string; onChange: (tags: string[]) => void }) {
  const [typed, setTyped] = useState(Array.isArray(value) ? value.join(', ') : '');
  return (
    <TextField
      label="Technologies" value={typed} problem={problem} hint="Separated by commas."
      onChange={(next) => { setTyped(next); onChange(next.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 50)); }}
    />
  );
}

type ParentFieldProps = { value: string; problem: string; isPlaced: boolean; onChange: (id: string) => void };

function ProjectField(props: ParentFieldProps) {
  const [projects, setProjects] = useState<ListedItem[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const request = new AbortController();
    listItems('kind=project', request.signal)
      .then(({ items }) => setProjects(items))
      .catch((reason) => { if (!request.signal.aborted) setError(errorMessage(reason)); });
    return () => request.abort();
  }, []);
  return <ParentField {...props} name="project" options={projects} problem={props.problem || error} />;
}

/** The project or thread that the item belongs to. */
function ParentField({ name, value, options, problem, hint, isPlaced, onChange }: ParentFieldProps & {
  name: 'project' | 'thread'; options: Array<{ id: string; title: string }> | null; hint?: string;
}) {
  const isListed = !value || options?.some(({ id }) => id === value);
  return (
    <FieldFrame label={name === 'project' ? 'Project' : 'Thread'} problem={problem} hint={hint ?? (isPlaced ? `It can’t move to another ${name} after it was published.` : undefined)}>
      <select value={value} disabled={isPlaced} aria-invalid={Boolean(problem)} onChange={(event) => onChange(event.target.value)}>
        <option value="">Choose a {name}</option>
        {!isListed && <option value={value}>{options ? `A ${name} that is not in the list` : 'Loading…'}</option>}
        {options?.map(({ id, title }) => <option key={id} value={id}>{title || 'Untitled'}</option>)}
      </select>
    </FieldFrame>
  );
}

function CoverField({ cover, problem, onChange }: { cover: Snapshot['cover']; problem: string; onChange: (cover: Snapshot['cover']) => void }) {
  const [error, setError] = useState('');
  const upload = async (file: File) => {
    setError('');
    try { onChange({ alt: '', focalX: 50, focalY: 50, ...cover, src: await uploadMedia(file) }); } catch (reason) { setError(errorMessage(reason)); }
  };
  return (
    <div className="admin-field">
      <MediaPositionEditor
        src={cover?.src ?? ''} x={cover?.focalX ?? 50} y={cover?.focalY ?? 50} alt={cover?.alt} label="Cover image"
        onChange={(focalX, focalY) => { if (cover) onChange({ ...cover, focalX, focalY }); }}
        onUpload={upload} onChoose={({ src, alt }) => onChange({ focalX: 50, focalY: 50, src, alt: cover?.alt || alt })} onRemove={() => onChange(null)}
      />
      {cover && (
        <FieldFrame label="Description for screen readers">
          <input value={cover.alt} maxLength={300} onChange={(event) => onChange({ ...cover, alt: event.target.value })} />
        </FieldFrame>
      )}
      {(error || problem) && <p className="admin-save-error" role="alert">{error || problem}</p>}
    </div>
  );
}
