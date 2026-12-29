'use client';

import { useState, type FormEvent } from 'react';
import { adminRequest, errorMessage } from '../admin-request';
import { useUnsavedChanges } from '../unsaved-changes';

export type PublicContactRecord = {
  id: number;
  email: string | null;
  phone_number: string | null;
  show_email: boolean;
  show_phone: boolean;
  github_url: string | null;
  linkedin_url: string | null;
  cv_url: string | null;
  updated_at: string;
};

export default function ContactEditor({ contact }: { contact: PublicContactRecord | null }) {
  const [savedForm, setSavedForm] = useState(() => ({ email: contact?.email ?? '', phoneNumber: contact?.phone_number ?? '', showEmail: contact?.show_email ?? false, showPhone: contact?.show_phone ?? false, githubUrl: contact?.github_url ?? '', linkedinUrl: contact?.linkedin_url ?? '', cvUrl: contact?.cv_url ?? '' }));
  const [form, setForm] = useState(savedForm);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const hasChanges = (Object.keys(form) as Array<keyof typeof form>).some((key) => form[key] !== savedForm[key]);
  useUnsavedChanges(hasChanges);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice('');
    setError('');
    setIsSaving(true);
    try {
      await adminRequest('/api/admin/content', 'Your changes were not saved.', { body: { kind: 'contact', ...form } });
      setSavedForm(form);
      setNotice('Public contact settings saved.');
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <form className="admin-profile-form admin-contact-settings" onSubmit={save} inert={isSaving}>
      <fieldset className="admin-profile-section">
        <legend><span>01</span><strong>Contact settings</strong><small>Public information</small></legend>
        <div className="admin-profile-fields">
          <label className="admin-profile-field"><span>Email</span><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
          <label className="admin-profile-field"><span>Phone number</span><input type="tel" placeholder="+46701234567" value={form.phoneNumber} onChange={(event) => setForm({ ...form, phoneNumber: event.target.value })} /></label>
          <fieldset className="admin-profile-field admin-contact-visibility">
            <legend>Public visibility</legend>
            <label className="admin-toggle-control"><input type="checkbox" checked={form.showEmail} onChange={(event) => setForm({ ...form, showEmail: event.target.checked })} /><span aria-hidden="true" /><strong>Show email publicly</strong></label>
            <label className="admin-toggle-control"><input type="checkbox" checked={form.showPhone} onChange={(event) => setForm({ ...form, showPhone: event.target.checked })} /><span aria-hidden="true" /><strong>Show phone publicly</strong></label>
          </fieldset>
          <label className="admin-profile-field"><span>GitHub</span><input value={form.githubUrl} onChange={(event) => setForm({ ...form, githubUrl: event.target.value })} /></label>
          <label className="admin-profile-field"><span>LinkedIn</span><input value={form.linkedinUrl} onChange={(event) => setForm({ ...form, linkedinUrl: event.target.value })} /></label>
          <label className="admin-profile-field"><span>CV / resume</span><input value={form.cvUrl} onChange={(event) => setForm({ ...form, cvUrl: event.target.value })} /></label>
        </div>
      </fieldset>
      <div className="admin-profile-actions"><div><p className="admin-profile-error" role="alert">{error}</p><p className="admin-profile-notice" role="status">{notice}</p>{!error && !notice && <small>{hasChanges ? 'Unsaved changes' : 'No unsaved changes'}</small>}</div><button className="admin-profile-save" type="submit" disabled={isSaving}>{isSaving ? 'Saving…' : 'Save Contact'}</button></div>
    </form>
  );
}
