'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { FooterSettings } from '@/lib/footer';
import { adminRequest } from '../admin-request';
import { CheckField, TextField } from '../components/field';
import SaveBar from '../components/save-bar';
import { Screen, Section } from '../components/screen';
import FooterEditor from '../footer-editor';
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

const formOf = (contact: PublicContactRecord | null) => ({
  email: contact?.email ?? '',
  phoneNumber: contact?.phone_number ?? '',
  showEmail: contact?.show_email ?? false,
  showPhone: contact?.show_phone ?? false,
  githubUrl: contact?.github_url ?? '',
  linkedinUrl: contact?.linkedin_url ?? '',
  cvUrl: contact?.cv_url ?? '',
});
type Form = ReturnType<typeof formOf>;

export default function ContactPanel({
  contact,
  footer,
}: {
  contact: PublicContactRecord | null;
  footer: FooterSettings | null;
}) {
  return (
    <Screen title="Contact" description="How visitors can reach you, and the links at the bottom of every page.">
      <ContactEditor contact={contact} />
      <FooterEditor settings={footer} />
    </Screen>
  );
}

function ContactEditor({ contact }: { contact: PublicContactRecord | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState(() => formOf(contact));
  const [form, setForm] = useState(saved);
  const action = useAction();
  const dirty = (Object.keys(form) as Array<keyof Form>).some((key) => form[key] !== saved[key]);
  useUnsavedChanges(dirty);

  const change = (changes: Partial<Form>) => {
    setForm((current) => ({ ...current, ...changes }));
    action.clear();
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    void action.run(async () => {
      await adminRequest('/api/admin/content', 'Your changes were not saved.', { body: { kind: 'contact', ...form } });
      setSaved(form);
      router.refresh();
      return 'Contact details saved.';
    });
  };

  return (
    <form aria-label="Contact details" onSubmit={save} inert={action.busy} noValidate>
      <Section
        title="Email and phone"
        description="Visitors only see what you switch on. The contact form works either way."
      >
        <div className="admin-field-group">
          <TextField label="Email" type="email" value={form.email} max={254} onChange={(email) => change({ email })} />
          <CheckField
            label="Show the email address"
            checked={form.showEmail}
            onChange={(showEmail) => change({ showEmail })}
          />
        </div>
        <div className="admin-field-group">
          <TextField
            label="Phone number"
            type="tel"
            value={form.phoneNumber}
            max={30}
            hint="With the country code, such as +46."
            onChange={(phoneNumber) => change({ phoneNumber })}
          />
          <CheckField
            label="Show the phone number"
            checked={form.showPhone}
            onChange={(showPhone) => change({ showPhone })}
          />
        </div>
      </Section>
      <Section title="Profiles" description="Leave a field empty to hide its link.">
        <TextField label="GitHub" type="url" value={form.githubUrl} onChange={(githubUrl) => change({ githubUrl })} />
        <TextField
          label="LinkedIn"
          type="url"
          value={form.linkedinUrl}
          onChange={(linkedinUrl) => change({ linkedinUrl })}
        />
        <TextField
          label="CV"
          type="url"
          value={form.cvUrl}
          hint="A link to the file."
          onChange={(cvUrl) => change({ cvUrl })}
        />
      </Section>
      <SaveBar
        action={action}
        dirty={dirty}
        label="Save contact details"
        onReset={() => {
          setForm(saved);
          action.clear();
        }}
      />
    </form>
  );
}
