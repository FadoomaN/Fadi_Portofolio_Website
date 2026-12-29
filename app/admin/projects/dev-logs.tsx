'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { DevLogEntry, ProjectVisibility } from '@/lib/projects';
import { adminRequest } from '../admin-request';
import DeleteButton from '../components/delete-button';
import SaveBar from '../components/save-bar';
import ProjectBlockEditor, { DEVLOG_BLOCK_TYPES } from '../project-block-editor';
import { confirmDiscard, useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';
import { blankDevLog, devLogToForm, inOrder, type DevLogForm } from './project-form';

const PATH = '/api/admin/project-devlogs';

type TextField = 'title' | 'slug' | 'entryDate' | 'version' | 'tag' | 'githubUrl';

export default function DevLogs({ projectId, initialEntries }: { projectId: string; initialEntries: DevLogEntry[] }) {
  const router = useRouter();
  const action = useAction();
  const [entries, setEntries] = useState(initialEntries);
  const [form, setForm] = useState<DevLogForm | null>(null);
  const [saved, setSaved] = useState<DevLogForm | null>(null);
  const dirty = Boolean(form) && JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedChanges(dirty);

  const show = (next: DevLogForm | null) => { setForm(next); setSaved(next); };
  const open = (next: DevLogForm | null) => {
    if (!confirmDiscard(dirty)) return;
    show(next);
    action.clear();
  };
  const change = (changes: Partial<DevLogForm>) => {
    setForm((current) => current && { ...current, ...changes });
    action.clear();
  };

  const save = () => action.run(async () => {
    if (!form) return;
    const { entry } = await adminRequest<{ entry: DevLogEntry }>(PATH, 'The dev log was not saved. Your text is still here.', {
      expects: 'entry', body: { ...form, blocks: inOrder(form.blocks), projectId },
    });
    setEntries((current) => current.some((item) => item.id === entry.id)
      ? current.map((item) => item.id === entry.id ? entry : item)
      : [entry, ...current]);
    show(null);
    router.refresh();
    return entry.status === 'published' ? 'Dev log saved and published.' : 'Dev log saved as a draft. Visitors can’t see it.';
  });

  const remove = (entry: DevLogEntry) => action.run(async () => {
    await adminRequest(`${PATH}?id=${entry.id}`, 'The dev log was not deleted.', { method: 'DELETE' });
    setEntries((current) => current.filter((item) => item.id !== entry.id));
    if (form?.id === entry.id) show(null);
    router.refresh();
    return 'Dev log deleted.';
  });

  const input = (label: string, key: TextField, type = 'text') => form && (
    <label className={key === 'githubUrl' ? 'wide' : undefined}>
      {label}
      <input type={type} value={form[key]} onChange={(event) => change({ [key]: event.target.value })} />
    </label>
  );

  return (
    <section className="project-admin-devlogs" inert={action.busy} aria-busy={action.busy}>
      <header>
        <small>DEVELOPMENT LOG</small>
        <h3>Chronological project notes</h3>
        <button type="button" disabled={!projectId} onClick={() => open(blankDevLog())}>+ NEW DEV LOG</button>
      </header>
      {!projectId && <p>Save the project before adding development logs.</p>}
      {!form && (
        <div className="admin-save-state">
          <p className="admin-save-error" role="alert">{action.error}</p>
          <p role="status">{action.notice}</p>
        </div>
      )}
      {entries.map((entry) => (
        <article key={entry.id}>
          <small>{[entry.entry_date, entry.version, entry.tag].filter(Boolean).join(' / ')}</small>
          <div>
            <h4>{entry.title}</h4>
            <p>{entry.summary}</p>
          </div>
          <button type="button" onClick={() => open(devLogToForm(entry))}>EDIT</button>
          <DeleteButton kind="dev log" title={entry.title} consequence="and its content will be removed. This can’t be undone." onDelete={() => void remove(entry)} />
        </article>
      ))}
      {form && (
        <div className="project-admin-log-form">
          {input('Title', 'title')}
          {input('Slug', 'slug')}
          {input('Date', 'entryDate', 'date')}
          {input('Version', 'version')}
          {input('Status / tag', 'tag')}
          <label>
            Visibility
            <select value={form.status} onChange={(event) => change({ status: event.target.value as ProjectVisibility })}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
          </label>
          <label className="wide">
            Summary
            <textarea value={form.summary} onChange={(event) => change({ summary: event.target.value })} />
          </label>
          {input('GitHub reference URL', 'githubUrl')}
          <div className="wide project-admin-log-blocks">
            <strong>DEV LOG CONTENT</strong>
            <ProjectBlockEditor ariaLabel="Dev log content blocks" blocks={form.blocks} types={DEVLOG_BLOCK_TYPES} onChange={(blocks) => change({ blocks })} />
          </div>
          <div className="wide">
            <SaveBar action={action} dirty={dirty} label="Save dev log" onSave={() => void save()}>
              <button type="button" className="admin-button" onClick={() => open(null)}>Close</button>
            </SaveBar>
          </div>
        </div>
      )}
    </section>
  );
}
