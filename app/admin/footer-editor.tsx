'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { footerIconOptions, type FooterLink, type FooterSettings } from '@/lib/footer';
import { randomUuid } from '@/lib/uuid';
import { adminRequest } from './admin-request';
import { CheckField, SelectField, TextField } from './components/field';
import OrderButtons, { moved } from './components/order-buttons';
import SaveBar from './components/save-bar';
import { Section } from './components/screen';
import { useUnsavedChanges } from './unsaved-changes';
import { useAction } from './use-action';

const ICON_NAMES: Record<string, string> = {
  link: 'Generic link',
  github: 'GitHub',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  instagram: 'Instagram',
  x: 'X / Twitter',
  discord: 'Discord',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  website: 'Website',
  email: 'Email',
};
const ICONS = footerIconOptions.map((icon) => [icon, ICON_NAMES[icon] ?? icon] as const);

const emptyLink = (): FooterLink => ({
  id: randomUuid(),
  label: '',
  url: 'https://',
  icon: 'link',
  newTab: true,
  enabled: true,
});

export default function FooterEditor({ settings }: { settings: FooterSettings | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState<FooterLink[]>(settings?.links ?? []);
  const [links, setLinks] = useState(saved);
  const action = useAction();
  const dirty = JSON.stringify(links) !== JSON.stringify(saved);
  useUnsavedChanges(dirty);

  const change = (next: (current: FooterLink[]) => FooterLink[]) => {
    setLinks(next);
    action.clear();
  };
  const update = (id: string, changes: Partial<FooterLink>) =>
    change((current) => current.map((link) => (link.id === id ? { ...link, ...changes } : link)));
  const save = (event: FormEvent) => {
    event.preventDefault();
    void action.run(async () => {
      await adminRequest('/api/admin/footer', 'Footer links were not saved.', { body: { links } });
      setSaved(links);
      router.refresh();
      return 'Footer links saved.';
    });
  };

  return (
    <form aria-label="Footer links" onSubmit={save} inert={action.busy} noValidate>
      <Section
        title="Footer links"
        description="Shown at the bottom of every page, in this order."
        actions={
          <button type="button" className="admin-button" onClick={() => change((current) => [...current, emptyLink()])}>
            Add a link
          </button>
        }
      >
        {!links.length && <p className="content-quiet">No links yet.</p>}
        {links.map((link, index) => (
          <fieldset className="admin-card is-wide" key={link.id}>
            <legend>{link.label || 'New link'}</legend>
            <TextField label="Text" value={link.label} max={80} onChange={(label) => update(link.id, { label })} />
            <TextField
              label="Address"
              type="url"
              value={link.url}
              max={500}
              onChange={(url) => update(link.id, { url })}
            />
            <SelectField
              label="Icon"
              value={link.icon}
              options={ICONS}
              onChange={(icon) => update(link.id, { icon })}
            />
            <div>
              <CheckField
                label="Show on the website"
                checked={link.enabled}
                onChange={(enabled) => update(link.id, { enabled })}
              />
              <CheckField
                label="Open in a new tab"
                checked={link.newTab}
                onChange={(newTab) => update(link.id, { newTab })}
              />
            </div>
            <div className="admin-actions is-wide">
              <OrderButtons
                name={link.label || 'the link'}
                index={index}
                count={links.length}
                onMove={(direction) => change((current) => moved(current, index, direction))}
              />
              <button
                type="button"
                className="admin-button is-danger"
                onClick={() => change((current) => current.filter(({ id }) => id !== link.id))}
              >
                Remove
              </button>
            </div>
          </fieldset>
        ))}
      </Section>
      <SaveBar action={action} dirty={dirty} label="Save footer links" onReset={() => change(() => saved)} />
    </form>
  );
}
