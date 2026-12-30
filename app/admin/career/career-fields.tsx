'use client';

import { serializeRichText } from '@/lib/rich-text';
import { CheckField, RichField, SelectField, TextField } from '../components/field';
import ImageField from '../components/image-field';
import { Section } from '../components/screen';
import RichTextEditor from '../rich-text-editor';
import { STATES, type ExperienceForm } from './career-api';

const TYPES = [
  ['full-time', 'Full-time'],
  ['part-time', 'Part-time'],
  ['internship', 'Internship'],
  ['contract', 'Contract'],
  ['freelance', 'Freelance'],
  ['education', 'Education'],
  ['other', 'Other'],
] as const;
const SUMMARY_MAX = 2000;

type Props = {
  form: ExperienceForm;
  isNew: boolean;
  problemOf: (field: string) => string;
  onChange: (changes: Partial<ExperienceForm>) => void;
};

/** The fields of one career entry. */
export default function CareerFields({ form, isNew, problemOf, onChange: change }: Props) {
  return (
    <>
      <Section title={isNew ? 'New entry' : 'Position'}>
        <TextField
          label="Role"
          value={form.role}
          max={140}
          problem={problemOf('role')}
          onChange={(role) => change({ role })}
        />
        <TextField
          label="Organization"
          value={form.organization}
          max={140}
          problem={problemOf('organization')}
          onChange={(organization) => change({ organization })}
        />
        <SelectField
          label="Type"
          value={form.employmentType}
          options={TYPES}
          problem={problemOf('employmentType')}
          onChange={(employmentType) => change({ employmentType })}
        />
        <TextField
          label="Place"
          value={form.location}
          max={140}
          hint="Such as Malmö, Sweden, or Remote."
          problem={problemOf('location')}
          onChange={(location) => change({ location })}
        />
      </Section>
      <Section title="Period">
        <TextField
          label="Start date"
          type="date"
          value={form.startDate}
          problem={problemOf('startDate')}
          onChange={(startDate) => change({ startDate })}
        />
        {!form.isCurrent && (
          <TextField
            label="End date"
            type="date"
            value={form.endDate}
            problem={problemOf('endDate')}
            onChange={(endDate) => change({ endDate })}
          />
        )}
        <CheckField
          label="I still do this"
          checked={form.isCurrent}
          onChange={(isCurrent) => change(isCurrent ? { isCurrent, endDate: '' } : { isCurrent })}
        />
      </Section>
      <Section title="Description">
        <RichField
          label="Summary"
          problem={problemOf('summary')}
          hint={
            form.summary.length > SUMMARY_MAX * 0.8
              ? `${form.summary.length} of ${SUMMARY_MAX} characters, formatting included.`
              : undefined
          }
        >
          <RichTextEditor value={form.summary} onChange={(value) => change({ summary: serializeRichText(value) })} />
        </RichField>
      </Section>
      <Section
        title="Image"
        description="A logo or a photo from the place. Visitors can’t see it yet: it appears together with the new design."
      >
        <div className="is-wide">
          <ImageField
            label="Image"
            shapes={['landscape', 'square']}
            value={form.image}
            problem={problemOf('image')}
            onChange={(image) => change({ image })}
          />
        </div>
      </Section>
      <Section title="On the website">
        <SelectField
          label="Visibility"
          value={form.status}
          options={STATES}
          problem={problemOf('status')}
          onChange={(status) => change({ status })}
        />
      </Section>
    </>
  );
}
