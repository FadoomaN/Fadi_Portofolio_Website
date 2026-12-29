'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { serializeRichText } from '@/lib/rich-text';
import { adminRequest, errorMessage } from '../admin-request';
import RichTextEditor from '../rich-text-editor';
import { confirmDiscard, useUnsavedChanges } from '../unsaved-changes';

export type ExperienceRecord = {
  id: string;
  organization: string;
  role: string;
  employment_type: string;
  location: string;
  summary: string;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  status: string;
  sort_order: number;
  updated_at: string;
};

type ExperienceFormState = {
  organization: string;
  role: string;
  employmentType: string;
  location: string;
  summary: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status: string;
  sortOrder: string;
};

const EMPTY_EXPERIENCE: ExperienceFormState = {
  organization: '',
  role: '',
  employmentType: 'full-time',
  location: '',
  summary: '',
  startDate: '',
  endDate: '',
  isCurrent: false,
  status: 'draft',
  sortOrder: '0',
};

const employmentTypes = [
  ['full-time', 'Full-time'],
  ['part-time', 'Part-time'],
  ['internship', 'Internship'],
  ['contract', 'Contract'],
  ['freelance', 'Freelance'],
  ['education', 'Education'],
  ['other', 'Other'],
] as const;

function experienceToForm(record: ExperienceRecord): ExperienceFormState {
  return {
    organization: record.organization,
    role: record.role,
    employmentType: record.employment_type,
    location: record.location,
    summary: record.summary,
    startDate: record.start_date,
    endDate: record.end_date ?? '',
    isCurrent: record.is_current,
    status: record.status,
    sortOrder: String(record.sort_order),
  };
}

function experiencePeriod(record: ExperienceRecord) {
  const start = record.start_date.slice(0, 4);
  const end = record.is_current ? 'Present' : record.end_date?.slice(0, 4) ?? '—';
  return `${start} / ${end}`;
}

export default function ExperienceEditor({ experiences }: { experiences: ExperienceRecord[] }) {
  const router = useRouter();
  const [records, setRecords] = useState(experiences);
  const [selectedId, setSelectedId] = useState<string | null>(experiences[0]?.id ?? null);
  const firstForm = experiences[0] ? experienceToForm(experiences[0]) : EMPTY_EXPERIENCE;
  const [savedForm, setSavedForm] = useState<ExperienceFormState>(firstForm);
  const [form, setForm] = useState<ExperienceFormState>(firstForm);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [deleteArmed, setDeleteArmed] = useState(false);
  const hasChanges = (Object.keys(form) as Array<keyof ExperienceFormState>)
    .some((key) => form[key] !== savedForm[key]);
  useUnsavedChanges(hasChanges);

  const clearFeedback = () => {
    setError('');
    setNotice('');
    setDeleteArmed(false);
  };

  const selectRecord = (record: ExperienceRecord) => {
    const nextForm = experienceToForm(record);
    setSelectedId(record.id);
    setSavedForm(nextForm);
    setForm(nextForm);
    clearFeedback();
  };

  const startNewRecord = () => {
    setSelectedId(null);
    setSavedForm(EMPTY_EXPERIENCE);
    setForm(EMPTY_EXPERIENCE);
    clearFeedback();
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const key = event.target.name as keyof ExperienceFormState;
    setForm((current) => ({ ...current, [key]: event.target.value }));
    clearFeedback();
  };

  const handleCurrentChange = (event: ChangeEvent<HTMLInputElement>) => {
    const isCurrent = event.target.checked;
    setForm((current) => ({ ...current, isCurrent, endDate: isCurrent ? '' : current.endDate }));
    clearFeedback();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setDeleteArmed(false);
    setIsSaving(true);

    try {
      const { experience: savedRecord } = await adminRequest<{ experience: ExperienceRecord }>(
        '/api/admin/experiences', 'Your changes were not saved.', { body: { ...form, id: selectedId }, expects: 'experience' },
      );
      const nextRecords = selectedId
        ? records.map((record) => record.id === savedRecord.id ? savedRecord : record)
        : [savedRecord, ...records];
      const nextForm = experienceToForm(savedRecord);

      setRecords(nextRecords);
      setSelectedId(savedRecord.id);
      setSavedForm(nextForm);
      setForm(nextForm);
      const statusNotice = savedRecord.status === 'published'
        ? 'Experience published and visible on the Experience page.'
        : savedRecord.status === 'archived'
          ? 'Experience archived and hidden from the public site.'
          : 'Experience saved as draft. It is not visible publicly.';
      setNotice(statusNotice);
      router.refresh();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    if (!deleteArmed) {
      setDeleteArmed(true);
      setNotice('Press delete again to confirm.');
      return;
    }

    setIsSaving(true);
    setError('');
    setNotice('');

    try {
      await adminRequest('/api/admin/experiences', 'The experience was not deleted.', { method: 'DELETE', body: { id: selectedId } });

      const nextRecords = records.filter((record) => record.id !== selectedId);
      setRecords(nextRecords);
      if (nextRecords[0]) selectRecord(nextRecords[0]);
      else startNewRecord();
      setNotice('Experience deleted.');
      router.refresh();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="admin-experience-manager" inert={isSaving}>
      <aside className="admin-experience-browser" aria-label="Saved experiences">
        <div className="admin-experience-toolbar">
          <span>{String(records.length).padStart(2, '0')} records</span>
          <button type="button" onClick={() => { if (confirmDiscard(hasChanges)) startNewRecord(); }}>+ New</button>
        </div>
        <div className="admin-experience-list">
          {records.length ? records.map((record) => (
            <button
              className={selectedId === record.id ? 'is-active' : ''}
              type="button"
              onClick={() => { if (record.id !== selectedId && confirmDiscard(hasChanges)) selectRecord(record); }}
              key={record.id}
            >
              <span>{record.status.toUpperCase()}</span>
              <strong>{record.role}</strong>
              <small>{record.organization}</small>
              <time>{experiencePeriod(record)}</time>
            </button>
          )) : (
            <p className="admin-experience-list-empty">No experience records yet.</p>
          )}
        </div>
      </aside>

      <form className="admin-experience-form" onSubmit={handleSubmit} noValidate>
        <div className="admin-experience-form-heading">
          <div>
            <span>{selectedId ? 'Editing record' : 'New record'}</span>
            <h3>{form.role || 'Untitled experience'}</h3>
          </div>
          <div className="admin-experience-publication-state">
            <span>Publication status</span>
            <i className={`admin-experience-status is-${form.status}`}>{form.status.toUpperCase()}</i>
            <small>{form.status === 'published' ? 'Visible on /experiences.' : form.status === 'archived' ? 'Archived and hidden from the public site.' : 'Draft — admin only, not visible publicly.'}</small>
          </div>
        </div>

        <div className="admin-experience-fields">
          <label className="admin-experience-field">
            <span>Role</span>
            <input name="role" value={form.role} onChange={handleChange} maxLength={140} required />
          </label>
          <label className="admin-experience-field">
            <span>Organization</span>
            <input name="organization" value={form.organization} onChange={handleChange} maxLength={140} required />
          </label>
          <label className="admin-experience-field">
            <span>Type</span>
            <select name="employmentType" value={form.employmentType} onChange={handleChange}>
              {employmentTypes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <label className="admin-experience-field">
            <span>Location</span>
            <input name="location" value={form.location} onChange={handleChange} maxLength={140} placeholder="Malmö, Sweden / Remote" />
          </label>
          <label className="admin-experience-field">
            <span>Start date</span>
            <input name="startDate" value={form.startDate} onChange={handleChange} type="date" required />
          </label>
          <label className="admin-experience-field">
            <span>End date</span>
            <input name="endDate" value={form.endDate} onChange={handleChange} type="date" disabled={form.isCurrent} />
          </label>
          <label className="admin-experience-current">
            <input type="checkbox" checked={form.isCurrent} onChange={handleCurrentChange} />
            <span>Current position</span>
          </label>
          <label className="admin-experience-field">
            <span>Publication status</span>
            <select name="status" value={form.status} onChange={handleChange}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          <label className="admin-experience-field">
            <span>Sort order</span>
            <input name="sortOrder" value={form.sortOrder} onChange={handleChange} type="number" min="-9999" max="9999" step="1" />
          </label>
          <div className="admin-experience-field admin-experience-summary">
            <span>Summary</span>
            <RichTextEditor value={form.summary} onChange={(value) => setForm((current) => ({ ...current, summary: serializeRichText(value) }))} />
            <small>{form.summary.length} / 2000</small>
          </div>
        </div>

        <div className="admin-experience-actions">
          <div>
            <p className="admin-profile-error" role="alert" aria-live="polite">{error}</p>
            <p className="admin-profile-notice" role="status" aria-live="polite">{notice}</p>
          </div>
          {selectedId && (
            <button
              className={`admin-experience-delete${deleteArmed ? ' is-armed' : ''}`}
              type="button"
              onClick={handleDelete}
              disabled={isSaving}
            >
              {deleteArmed ? 'Confirm delete' : 'Delete'}
            </button>
          )}
          <button
            className="admin-profile-reset"
            type="button"
            onClick={() => setForm(savedForm)}
            disabled={!hasChanges || isSaving}
          >
            Reset
          </button>
          <button className="admin-profile-save" type="submit" disabled={!hasChanges || isSaving}>
            <span>{isSaving ? 'Saving…' : selectedId ? 'Save changes' : 'Create record'}</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>
    </div>
  );
}
