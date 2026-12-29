'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { errorMessage, uploadMedia } from '../admin-request';
import MediaPositionEditor from '../media-position-editor';
import { listItems, type ContentKind, type ListedItem, type Snapshot } from './content-api';
import { KINDS } from './content-kinds';

type Props = {
  kind: ContentKind;
  snapshot: Snapshot;
  /** The field that the server refused, with the reason. */
  problem: { field: string; message: string } | null;
  onChange: (changes: Partial<Snapshot>) => void;
};

export default function ContentDetails({ kind, snapshot, problem, onChange }: Props) {
  const { fields } = snapshot;
  const setField = (name: string, value: unknown) => onChange({ fields: { ...fields, [name]: value } });
  const problemOf = (name: string) => (problem?.field === name ? problem.message : '');
  const text = (label: string, name: string, options: { type?: string; max?: number; hint?: string } = {}) => (
    <TextField label={label} value={String(fields[name] ?? '')} problem={problemOf(name)} onChange={(value) => setField(name, value)} {...options} />
  );

  return (
    <div className="content-details">
      {kind === 'devlog' && <ProjectField value={String(fields.projectId ?? '')} problem={problemOf('projectId')} onChange={(value) => setField('projectId', value)} />}
      <TextField label="Address" value={snapshot.slug} max={120} hint="The last part of the page’s web address." problem={problemOf('slug')} onChange={(slug) => onChange({ slug })} />
      <FieldFrame label="Summary" problem={problemOf('summary') || problemOf('description')} hint={kind === 'news' ? 'Shown on the home page. The start of the text is used when this is empty.' : undefined}>
        <textarea rows={4} maxLength={1000} value={snapshot.summary} onChange={(event) => onChange({ summary: event.target.value })} />
      </FieldFrame>
      {kind !== 'devlog' && <CoverField cover={snapshot.cover} problem={problemOf('cover')} onChange={(cover) => onChange({ cover })} />}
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
        <FieldFrame label="Progress in percent" problem={problemOf('progress')} hint="Leave empty to hide it.">
          <input type="number" min="0" max="100" value={String(fields.progress ?? '')} onChange={(event) => setField('progress', event.target.value === '' ? null : Number(event.target.value))} />
        </FieldFrame>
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

function FieldFrame({ label, problem, hint, children }: { label: string; problem?: string; hint?: string; children: ReactNode }) {
  return (
    <label className={`admin-field${problem ? ' has-problem' : ''}`}>
      <span>{label}</span>
      {children}
      {(problem || hint) && <small>{problem || hint}</small>}
    </label>
  );
}

type TextFieldProps = { label: string; value: string; problem?: string; hint?: string; type?: string; max?: number; onChange: (value: string) => void };

function TextField({ label, value, problem, hint, type = 'text', max = 2000, onChange }: TextFieldProps) {
  return (
    <FieldFrame label={label} problem={problem} hint={hint}>
      <input type={type} value={value} maxLength={type === 'date' ? undefined : max} aria-invalid={Boolean(problem)} onChange={(event) => onChange(event.target.value)} />
    </FieldFrame>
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

function ProjectField({ value, problem, onChange }: { value: string; problem: string; onChange: (id: string) => void }) {
  const [projects, setProjects] = useState<ListedItem[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const request = new AbortController();
    listItems('kind=project', request.signal)
      .then(({ items }) => setProjects(items))
      .catch((reason) => { if (!request.signal.aborted) setError(errorMessage(reason)); });
    return () => request.abort();
  }, []);
  const isListed = !value || projects?.some(({ id }) => id === value);
  return (
    <FieldFrame label={KINDS.project.name} problem={problem || error}>
      <select value={value} aria-invalid={Boolean(problem)} onChange={(event) => onChange(event.target.value)}>
        <option value="">Choose a project</option>
        {!isListed && <option value={value}>{projects ? 'A project in the trash' : 'Loading…'}</option>}
        {projects?.map(({ id, title }) => <option key={id} value={id}>{title || 'Untitled'}</option>)}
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
        onUpload={upload} onRemove={() => onChange(null)}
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
