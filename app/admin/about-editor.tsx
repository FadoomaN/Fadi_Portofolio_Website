'use client';

import { useEffect, useReducer, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { aboutEditorReducer, aboutIsDirty, type AboutRecord, type AboutSectionRecord } from '@/lib/about';
import { serializeRichText } from '@/lib/rich-text';
import { randomUuid } from '@/lib/uuid';
import { adminRequest } from './admin-request';
import { RichField, SelectField, TextField } from './components/field';
import ImageField from './components/image-field';
import OrderButtons, { moved } from './components/order-buttons';
import SaveBar from './components/save-bar';
import { Screen, Section } from './components/screen';
import RichTextEditor from './rich-text-editor';
import { useUnsavedChanges } from './unsaved-changes';
import { useAction } from './use-action';

const SHAPES = [['portrait', 'Portrait'], ['landscape', 'Landscape'], ['square', 'Square']] as const;
const SIDES = [['left', 'Left of the text'], ['right', 'Right of the text']] as const;

export default function AboutEditor({ about, sections }: { about: AboutRecord | null; sections: AboutSectionRecord[] }) {
  const router = useRouter();
  const initial = { intro: about?.intro ?? '', sections, updatedAt: about?.updated_at ?? '' };
  const [state, dispatch] = useReducer(aboutEditorReducer, { current: initial, saved: initial });
  const { intro, sections: records } = state.current;
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const action = useAction();
  const dirty = aboutIsDirty(state);

  useEffect(() => {
    dispatch({ type: 'received', snapshot: { intro: about?.intro ?? '', sections, updatedAt: about?.updated_at ?? '' } });
  }, [about, sections]);

  useUnsavedChanges(dirty);

  const edit = (current: typeof state.current) => {
    if (action.busy) return;
    dispatch({ type: 'edit', current });
    action.clear();
  };
  const setRecords = (change: (current: AboutSectionRecord[]) => AboutSectionRecord[]) => {
    edit({ ...state.current, sections: change(records) });
  };
  const updateSection = (id: string, changes: Partial<AboutSectionRecord>) => {
    setRecords((current) => current.map((section) => section.id === id ? { ...section, ...changes } : section));
  };

  const saveAbout = (event: FormEvent) => {
    event.preventDefault();
    if (!dirty) return;
    if (records.some((section) => !section.label.trim() || !section.heading.trim())) {
      action.fail('Every section needs a label and a heading.');
      return;
    }
    void action.run(async () => {
      const result = await adminRequest<{ record: AboutRecord; sections: AboutSectionRecord[] }>(
        '/api/admin/content', 'About was not saved. Your edits are still here.', { body: { kind: 'about', intro, sections: records }, expects: 'sections' },
      );
      dispatch({ type: 'saved', snapshot: { intro: result.record.intro, sections: result.sections, updatedAt: result.record.updated_at } });
      setExpandedId((current) => current?.startsWith('new-') ? current.slice(4) : current);
      router.refresh();
      return 'Saved. Visitors see this version.';
    });
  };

  const addSection = () => {
    const section: AboutSectionRecord = {
      id: `new-${randomUuid()}`, about_id: 1, label: '', heading: '', body: '',
      media_reference: null, media_alt: '', media_position: 'left', media_shape: 'portrait',
      media_position_x: 50, media_position_y: 50,
      meta: '', sort_order: records.length, updated_at: '',
    };
    setRecords((current) => [...current, section]);
    setExpandedId(section.id);
  };

  const inOrder = (list: AboutSectionRecord[]) => list.map((section, order) => ({ ...section, sort_order: order }));
  const removeSection = (id: string) => {
    setRecords((current) => inOrder(current.filter((section) => section.id !== id)));
    setExpandedId(null);
  };

  return (
    <Screen
      title="About" description="Who you are, in your own words and pictures."
      actions={<a className="admin-button" href="https://fadialhazim.com/about" target="_blank" rel="noreferrer">View the public page</a>}
    >
      <form onSubmit={saveAbout} inert={action.busy} aria-busy={action.busy} noValidate>
        <Section title="Introduction" description="Stands at the top of the page.">
          <RichField label="Text"><RichTextEditor value={intro} onChange={(value) => edit({ ...state.current, intro: serializeRichText(value) })} /></RichField>
        </Section>
        <Section
          title="Sections" description="They follow the introduction in this order. Open one to edit it."
          actions={<button type="button" className="admin-button" onClick={addSection}>Add a section</button>}
        >
          {!records.length && <p className="content-quiet">No sections yet.</p>}
          <ol className="admin-stack is-wide">
            {records.map((section, index) => {
              const name = section.heading || 'New section';
              const isOpen = expandedId === section.id;
              return (
                <li key={section.id}>
                  <div className="admin-stack-row">
                    <button type="button" aria-expanded={isOpen} onClick={() => setExpandedId(isOpen ? null : section.id)}>{name}</button>
                    <OrderButtons name={name} index={index} count={records.length} onMove={(direction) => setRecords((current) => inOrder(moved(current, index, direction)))} />
                  </div>
                  {isOpen && <AboutSection section={section} onChange={(changes) => updateSection(section.id, changes)} onRemove={() => removeSection(section.id)} />}
                </li>
              );
            })}
          </ol>
        </Section>
        <SaveBar action={action} dirty={dirty} label="Save About" onReset={() => { dispatch({ type: 'reset' }); setExpandedId(null); action.clear(); }} />
      </form>
    </Screen>
  );
}

type AboutSectionProps = { section: AboutSectionRecord; onChange: (changes: Partial<AboutSectionRecord>) => void; onRemove: () => void };

function AboutSection({ section, onChange, onRemove }: AboutSectionProps) {
  const { media_reference: src, media_alt: alt, media_position_x: focalX = 50, media_position_y: focalY = 50, media_shape: shape } = section;
  return (
    <div className="admin-fields">
      <TextField label="Label" value={section.label} hint="A word or two above the heading." onChange={(label) => onChange({ label })} />
      <TextField label="Heading" value={section.heading} onChange={(heading) => onChange({ heading })} />
      <RichField label="Text"><RichTextEditor value={section.body} onChange={(value) => onChange({ body: serializeRichText(value) })} /></RichField>
      <TextField label="Small print" value={section.meta} hint="A short line under the text, such as a place or a year." onChange={(meta) => onChange({ meta })} />
      <div className="is-wide">
        <ImageField
          label="Image" shapes={[shape]} value={src ? { src, alt, focalX, focalY } : null}
          onChange={(image) => onChange({ media_reference: image?.src ?? '', media_alt: image?.alt ?? '', media_position_x: image?.focalX ?? 50, media_position_y: image?.focalY ?? 50 })}
        />
      </div>
      <SelectField label="Image shape" value={shape} options={SHAPES} onChange={(value) => onChange({ media_shape: value as AboutSectionRecord['media_shape'] })} />
      <SelectField label="Image place" value={section.media_position} options={SIDES} onChange={(value) => onChange({ media_position: value as AboutSectionRecord['media_position'] })} />
      <div className="admin-actions is-wide"><button type="button" className="admin-button is-danger" onClick={onRemove}>Remove this section</button></div>
    </div>
  );
}
