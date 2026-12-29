'use client';

import { useState } from 'react';
import { serializeRichText } from '@/lib/rich-text';
import { randomUuid } from '@/lib/uuid';
import { RichField, SelectField, TextField } from './components/field';
import ImageField, { type ImageValue } from './components/image-field';
import OrderButtons, { moved } from './components/order-buttons';
import { Screen, Section } from './components/screen';
import StoredForm, { type StoredFields } from './components/stored-form';
import RichTextEditor from './rich-text-editor';

type SectionValue = {
  id: string;
  label: string;
  heading: string;
  body: string;
  meta: string;
  image: ImageValue | null;
  imageSide: 'left' | 'right';
  imageShape: 'portrait' | 'landscape' | 'square';
};
type About = { intro: string; sections: SectionValue[]; updatedAt: string };

const SHAPES = [
  ['portrait', 'Portrait'],
  ['landscape', 'Landscape'],
  ['square', 'Square'],
] as const;
const SIDES = [
  ['left', 'Left of the text'],
  ['right', 'Right of the text'],
] as const;

export default function AboutEditor() {
  return (
    <Screen
      title="About"
      description="Who you are, in your own words and pictures."
      actions={
        <a className="admin-button" href="https://fadialhazim.com/about" target="_blank" rel="noreferrer">
          View the public page
        </a>
      }
    >
      <StoredForm<About> path="/api/admin/about" label="Save About">
        {(fields) => <AboutFields {...fields} />}
      </StoredForm>
    </Screen>
  );
}

function AboutFields({ value: { intro, sections }, change, problemOf }: StoredFields<About>) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const update = (id: string, changes: Partial<SectionValue>) => {
    change({ sections: sections.map((section) => (section.id === id ? { ...section, ...changes } : section)) });
  };
  const add = () => {
    const id = randomUuid();
    change({
      sections: [
        ...sections,
        { id, label: '', heading: '', body: '', meta: '', image: null, imageSide: 'left', imageShape: 'portrait' },
      ],
    });
    setExpandedId(id);
  };

  return (
    <>
      <Section title="Introduction" description="Stands at the top of the page.">
        <RichField label="Text" problem={problemOf('intro')}>
          <RichTextEditor value={intro} onChange={(text) => change({ intro: serializeRichText(text) })} />
        </RichField>
      </Section>
      <Section
        title="Sections"
        description="They follow the introduction in this order. Open one to edit it."
        actions={
          <button type="button" className="admin-button" onClick={add}>
            Add a section
          </button>
        }
      >
        {!sections.length && <p className="content-quiet">No sections yet.</p>}
        <ol className="admin-stack is-wide">
          {sections.map((section, index) => {
            const name = section.heading || 'New section';
            const isOpen = expandedId === section.id;
            return (
              <li key={section.id}>
                <div className="admin-stack-row">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedId(isOpen ? null : section.id)}
                  >
                    {name}
                  </button>
                  <OrderButtons
                    name={name}
                    index={index}
                    count={sections.length}
                    onMove={(direction) => change({ sections: moved(sections, index, direction) })}
                  />
                </div>
                {isOpen && (
                  <AboutSection
                    section={section}
                    onChange={(changes) => update(section.id, changes)}
                    onRemove={() => change({ sections: sections.filter(({ id }) => id !== section.id) })}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </Section>
    </>
  );
}

type AboutSectionProps = {
  section: SectionValue;
  onChange: (changes: Partial<SectionValue>) => void;
  onRemove: () => void;
};

function AboutSection({ section, onChange, onRemove }: AboutSectionProps) {
  return (
    <div className="admin-fields">
      <TextField
        label="Label"
        value={section.label}
        hint="A word or two above the heading."
        onChange={(label) => onChange({ label })}
      />
      <TextField label="Heading" value={section.heading} onChange={(heading) => onChange({ heading })} />
      <RichField label="Text">
        <RichTextEditor value={section.body} onChange={(value) => onChange({ body: serializeRichText(value) })} />
      </RichField>
      <TextField
        label="Small print"
        value={section.meta}
        hint="A short line under the text, such as a place or a year."
        onChange={(meta) => onChange({ meta })}
      />
      <div className="is-wide">
        <ImageField
          label="Image"
          shapes={[section.imageShape]}
          value={section.image}
          onChange={(image) => onChange({ image })}
        />
      </div>
      <SelectField
        label="Image shape"
        value={section.imageShape}
        options={SHAPES}
        onChange={(value) => onChange({ imageShape: value as SectionValue['imageShape'] })}
      />
      <SelectField
        label="Image place"
        value={section.imageSide}
        options={SIDES}
        onChange={(value) => onChange({ imageSide: value as SectionValue['imageSide'] })}
      />
      <div className="admin-actions is-wide">
        <button type="button" className="admin-button is-danger" onClick={onRemove}>
          Remove this section
        </button>
      </div>
    </div>
  );
}
