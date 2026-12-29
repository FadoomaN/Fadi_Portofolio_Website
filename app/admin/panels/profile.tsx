'use client';

import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { adminRequest, uploadMedia } from '../admin-request';
import LibraryButton from '../media/library-button';
import SaveBar from '../components/save-bar';
import { useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';

export type ProfileRecord = {
  first_name: string;
  last_name: string;
  role: string;
  kicker: string;
  portrait_media_reference: string | null;
  portrait_alt: string;
  portrait_object_position: 'center' | 'top' | 'bottom';
  updated_at: string;
};

type ProfileFormState = {
  firstName: string;
  lastName: string;
  role: string;
  kicker: string;
  portraitMediaReference: string;
  portraitAlt: string;
  portraitObjectPosition: 'center' | 'top' | 'bottom';
};

const DEFAULT_PORTRAIT_REFERENCE = '/fadi-gray-suit.jpg';
const DEFAULT_PORTRAIT_ALT = 'Fadi Al Hazim wearing a gray suit';


export default function ProfileEditor({ profile }: { profile: ProfileRecord | null }) {
  const router = useRouter();
  const initialForm = useMemo<ProfileFormState>(() => ({
    firstName: profile?.first_name ?? '',
    lastName: profile?.last_name ?? '',
    role: profile?.role ?? '',
    kicker: profile?.kicker ?? '',
    portraitMediaReference: profile?.portrait_media_reference || DEFAULT_PORTRAIT_REFERENCE,
    portraitAlt: profile?.portrait_alt || DEFAULT_PORTRAIT_ALT,
    portraitObjectPosition: profile?.portrait_object_position ?? 'center',
  }), [profile]);
  const [savedForm, setSavedForm] = useState(initialForm);
  const [form, setForm] = useState(initialForm);
  const action = useAction();
  const hasChanges = (Object.keys(form) as Array<keyof ProfileFormState>)
    .some((key) => form[key] !== savedForm[key]);
  useUnsavedChanges(hasChanges);

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const key = event.target.name as keyof ProfileFormState;
    setForm((current) => ({ ...current, [key]: event.target.value }));
    action.clear();
  };

  const handleReset = () => {
    setForm(savedForm);
    action.clear();
  };

  const handlePortraitUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    await action.run(async () => {
      const url = await uploadMedia(file);
      setForm((current) => ({ ...current, portraitMediaReference: url }));
      return 'Portrait uploaded. Save the profile to keep it.';
    });
    input.value = '';
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void action.run(async () => {
      await adminRequest('/api/admin/profile', 'Your changes were not saved.', { body: form });
      setSavedForm(form);
      router.refresh();
      return 'Profile saved. Public changes are now live.';
    });
  };

  return (
    <form className="admin-profile-form" onSubmit={handleSubmit} inert={action.busy} noValidate>
      <fieldset className="admin-profile-section">
        <legend>
          <span>01</span>
          <strong>Public identity</strong>
          <small>Visible on the website</small>
        </legend>

        <div className="admin-profile-fields">
          <label className="admin-profile-field">
            <span>First name</span>
            <input name="firstName" value={form.firstName} onChange={handleChange} maxLength={80} autoComplete="given-name" required />
          </label>
          <label className="admin-profile-field">
            <span>Last name</span>
            <input name="lastName" value={form.lastName} onChange={handleChange} maxLength={80} autoComplete="family-name" required />
          </label>
          <label className="admin-profile-field">
            <span>Professional title</span>
            <input name="role" value={form.role} onChange={handleChange} maxLength={120} autoComplete="organization-title" required />
          </label>
          <label className="admin-profile-field">
            <span>Introduction label</span>
            <input name="kicker" value={form.kicker} onChange={handleChange} maxLength={80} required />
          </label>
          <label className="admin-profile-field">
            <span>Portrait</span>
            <div className="admin-profile-upload">
              <div className="admin-media-preview is-portrait">
                {form.portraitMediaReference ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.portraitMediaReference} alt={form.portraitAlt} style={{ objectPosition: form.portraitObjectPosition }} />
                ) : <span>No portrait selected.</span>}
              </div>
              <div className="media-actions">
                <label className="admin-upload-button">
                  {action.busy ? 'Working…' : 'Choose image'}
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handlePortraitUpload} />
                </label>
                <LibraryButton onChoose={({ src }) => { setForm((current) => ({ ...current, portraitMediaReference: src })); action.clear(); }} />
                <button type="button" className="admin-profile-reset" onClick={() => { setForm((current) => ({ ...current, portraitMediaReference: '' })); action.clear(); }}>
                  Remove image
                </button>
              </div>
              <input name="portraitMediaReference" value={form.portraitMediaReference} onChange={handleChange} aria-label="Portrait media reference" />
            </div>
          </label>
          <label className="admin-profile-field">
            <span>Portrait alt text</span>
            <input name="portraitAlt" value={form.portraitAlt} onChange={handleChange} maxLength={180} />
          </label>
          <label className="admin-profile-field">
            <span>Portrait crop</span>
            <select name="portraitObjectPosition" value={form.portraitObjectPosition} onChange={handleChange}>
              <option value="center">Center</option><option value="top">Top</option><option value="bottom">Bottom</option>
            </select>
          </label>
        </div>
      </fieldset>

      <SaveBar action={action} dirty={hasChanges} label="Save profile" onReset={handleReset} />
    </form>
  );
}
