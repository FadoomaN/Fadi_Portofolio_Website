'use client';

import { useState, type FormEvent } from 'react';
import { adminRequest } from '../admin-request';
import SaveBar from '../components/save-bar';
import { useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';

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
  const action = useAction();
  const hasChanges = (Object.keys(form) as Array<keyof typeof form>).some((key) => form[key] !== savedForm[key]);
  useUnsavedChanges(hasChanges);
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void action.run(async () => {
      await adminRequest('/api/admin/content', 'Your changes were not saved.', { body: { kind: 'contact', ...form } });
      setSavedForm(form);
      return 'Public contact settings saved.';
    });
  };
  const change = (changes: Partial<typeof form>) => { setForm({ ...form, ...changes }); action.clear(); };
  return (
    <form className="admin-profile-form admin-contact-settings" onSubmit={save} inert={action.busy}>
      <fieldset className="admin-profile-section">
        <legend><span>01</span><strong>Contact settings</strong><small>Public information</small></legend>
        <div className="admin-profile-fields">
          <label className="admin-profile-field"><span>Email</span><input type="email" value={form.email} onChange={(event) => change({ email: event.target.value })} /></label>
          <label className="admin-profile-field"><span>Phone number</span><input type="tel" placeholder="+46701234567" value={form.phoneNumber} onChange={(event) => change({ phoneNumber: event.target.value })} /></label>
          <fieldset className="admin-profile-field admin-contact-visibility">
            <legend>Public visibility</legend>
            <label className="admin-toggle-control"><input type="checkbox" checked={form.showEmail} onChange={(event) => change({ showEmail: event.target.checked })} /><span aria-hidden="true" /><strong>Show email publicly</strong></label>
            <label className="admin-toggle-control"><input type="checkbox" checked={form.showPhone} onChange={(event) => change({ showPhone: event.target.checked })} /><span aria-hidden="true" /><strong>Show phone publicly</strong></label>
          </fieldset>
          <label className="admin-profile-field"><span>GitHub</span><input value={form.githubUrl} onChange={(event) => change({ githubUrl: event.target.value })} /></label>
          <label className="admin-profile-field"><span>LinkedIn</span><input value={form.linkedinUrl} onChange={(event) => change({ linkedinUrl: event.target.value })} /></label>
          <label className="admin-profile-field"><span>CV / resume</span><input value={form.cvUrl} onChange={(event) => change({ cvUrl: event.target.value })} /></label>
        </div>
      </fieldset>
      <SaveBar action={action} dirty={hasChanges} label="Save Contact" onReset={() => { setForm(savedForm); action.clear(); }} />
    </form>
  );
}
