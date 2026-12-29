'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { adminRequest } from '../admin-request';
import { SelectField, TextField } from '../components/field';
import ImageField from '../components/image-field';
import SaveBar from '../components/save-bar';
import { Screen, Section } from '../components/screen';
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

const DEFAULT_PORTRAIT = { src: '/fadi-gray-suit.jpg', alt: 'Fadi Al Hazim wearing a gray suit' };
const CROPS = [['top', 'The top'], ['center', 'The middle'], ['bottom', 'The bottom']] as const;

const formOf = (profile: ProfileRecord | null) => ({
  firstName: profile?.first_name ?? '',
  lastName: profile?.last_name ?? '',
  role: profile?.role ?? '',
  kicker: profile?.kicker ?? '',
  portraitMediaReference: profile?.portrait_media_reference || DEFAULT_PORTRAIT.src,
  portraitAlt: profile?.portrait_alt || DEFAULT_PORTRAIT.alt,
  portraitObjectPosition: profile?.portrait_object_position ?? 'center' as string,
});
type Form = ReturnType<typeof formOf>;

export default function ProfileEditor({ profile }: { profile: ProfileRecord | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState(() => formOf(profile));
  const [form, setForm] = useState(saved);
  const action = useAction();
  const dirty = (Object.keys(form) as Array<keyof Form>).some((key) => form[key] !== saved[key]);
  useUnsavedChanges(dirty);

  const change = (changes: Partial<Form>) => { setForm((current) => ({ ...current, ...changes })); action.clear(); };
  const save = (event: FormEvent) => {
    event.preventDefault();
    void action.run(async () => {
      await adminRequest('/api/admin/profile', 'Your changes were not saved.', { body: form });
      setSaved(form);
      router.refresh();
      return 'Saved. Visitors see this version.';
    });
  };

  return (
    <Screen title="Profile" description="Your name, title and portrait, as visitors meet them on the home page.">
      <form onSubmit={save} inert={action.busy} noValidate>
        <Section title="Name and title">
          <TextField label="First name" value={form.firstName} max={80} onChange={(firstName) => change({ firstName })} />
          <TextField label="Last name" value={form.lastName} max={80} onChange={(lastName) => change({ lastName })} />
          <TextField label="Greeting" value={form.kicker} max={80} hint="The short line above your name, such as “Hello, I’m”." onChange={(kicker) => change({ kicker })} />
          <TextField label="Professional title" value={form.role} max={120} onChange={(role) => change({ role })} />
        </Section>
        <Section title="Portrait">
          <ImageField
            label="Portrait" isRequired altMax={180}
            value={{ src: form.portraitMediaReference, alt: form.portraitAlt, focalX: 50, focalY: 50 }}
            onChange={(image) => { if (image) change({ portraitMediaReference: image.src, portraitAlt: image.alt }); }}
          />
          <SelectField label="Keep visible when cropped" value={form.portraitObjectPosition} options={CROPS} onChange={(portraitObjectPosition) => change({ portraitObjectPosition })} />
        </Section>
        <SaveBar action={action} dirty={dirty} label="Save profile" onReset={() => { setForm(saved); action.clear(); }} />
      </form>
    </Screen>
  );
}
