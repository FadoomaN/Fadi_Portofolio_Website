'use client';

import { useState, type FormEvent } from 'react';
import { serializeRichText } from '@/lib/rich-text';
import { AdminRequestError, adminRequest } from '../admin-request';
import DeleteButton from '../components/delete-button';
import { CheckField, NumberField, RichField, SelectField, TextField } from '../components/field';
import ImageField, { type ImageValue } from '../components/image-field';
import SaveBar from '../components/save-bar';
import { Screen, Section, Split, SplitEntry } from '../components/screen';
import RichTextEditor from '../rich-text-editor';
import { confirmDiscard, useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';
import { Loading, useLoaded } from '../use-loaded';

type ExperienceRecord = {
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
  image: ImageValue | null;
  updated_at: string;
};

const TYPES = [
  ['full-time', 'Full-time'],
  ['part-time', 'Part-time'],
  ['internship', 'Internship'],
  ['contract', 'Contract'],
  ['freelance', 'Freelance'],
  ['education', 'Education'],
  ['other', 'Other'],
] as const;
const STATES = [
  ['draft', 'Draft'],
  ['published', 'Public'],
  ['archived', 'Archived'],
] as const;
const NOTICES: Record<string, string> = {
  draft: 'Saved. Only you can see this entry.',
  published: 'Saved. Visitors see this version.',
  archived: 'Saved. Visitors can’t see this entry.',
};
const SUMMARY_MAX = 2000;

const formOf = (record: ExperienceRecord | null) => ({
  organization: record?.organization ?? '',
  role: record?.role ?? '',
  employmentType: record?.employment_type ?? 'full-time',
  location: record?.location ?? '',
  summary: record?.summary ?? '',
  startDate: record?.start_date ?? '',
  endDate: record?.end_date ?? '',
  isCurrent: record?.is_current ?? false,
  status: record?.status ?? 'draft',
  sortOrder: (record?.sort_order ?? 0) as number | null,
  image: record?.image ?? null,
});
type Form = ReturnType<typeof formOf>;

function periodOf({ start_date: start, end_date: end, is_current: isCurrent }: ExperienceRecord) {
  return `${start.slice(0, 4)} – ${isCurrent ? 'now' : (end?.slice(0, 4) ?? '?')}`;
}

const TEXTS = {
  title: 'Career',
  description: 'Jobs, education and other experience, as listed on the Experience page.',
};

export default function CareerPanel() {
  const { result, error, retry } = useLoaded<{ experiences: ExperienceRecord[] }>('/api/admin/experiences');
  return result ? (
    <Career experiences={result.experiences} />
  ) : (
    <Screen {...TEXTS}>
      <Loading error={error} retry={retry} />
    </Screen>
  );
}

function Career({ experiences }: { experiences: ExperienceRecord[] }) {
  const [records, setRecords] = useState(experiences);
  const [selectedId, setSelectedId] = useState<string | null>(experiences[0]?.id ?? null);
  const [saved, setSaved] = useState(() => formOf(experiences[0] ?? null));
  const [form, setForm] = useState(saved);
  const [refused, setRefused] = useState<{ field: string; message: string } | null>(null);
  const action = useAction();
  const dirty = (Object.keys(form) as Array<keyof Form>).some((key) => form[key] !== saved[key]);
  useUnsavedChanges(dirty);
  const problemOf = (field: string) => (refused?.field === field ? refused.message : '');

  const show = (record: ExperienceRecord | null) => {
    setSelectedId(record?.id ?? null);
    setSaved(formOf(record));
    setForm(formOf(record));
    setRefused(null);
  };
  const open = (record: ExperienceRecord | null) => {
    if ((record && record.id === selectedId) || !confirmDiscard(dirty)) return;
    show(record);
    action.clear();
  };
  const change = (changes: Partial<Form>) => {
    setForm((current) => ({ ...current, ...changes }));
    setRefused(null);
    action.clear();
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    void action.run(async () => {
      try {
        const { experience } = await adminRequest<{ experience: ExperienceRecord }>(
          '/api/admin/experiences',
          'Your changes were not saved.',
          { body: { ...form, id: selectedId }, expects: 'experience' },
        );
        setRecords((current) =>
          selectedId
            ? current.map((record) => (record.id === experience.id ? experience : record))
            : [experience, ...current],
        );
        show(experience);
        return NOTICES[experience.status];
      } catch (reason) {
        if (reason instanceof AdminRequestError && reason.field)
          setRefused({ field: reason.field, message: reason.message });
        throw reason;
      }
    });
  };
  const remove = () =>
    void action.run(async () => {
      await adminRequest('/api/admin/experiences', 'The entry was not deleted.', {
        method: 'DELETE',
        body: { id: selectedId },
      });
      const remaining = records.filter(({ id }) => id !== selectedId);
      setRecords(remaining);
      show(remaining[0] ?? null);
      return 'Deleted.';
    });

  return (
    <Screen
      {...TEXTS}
      actions={
        <button type="button" className="admin-button is-primary" disabled={action.busy} onClick={() => open(null)}>
          New entry
        </button>
      }
    >
      <Split
        listLabel="Career entries"
        list={
          records.length ? (
            records.map((record) => (
              <SplitEntry
                key={record.id}
                title={record.role}
                detail={record.organization}
                isCurrent={record.id === selectedId}
                note={`${periodOf(record)}, ${STATES.find(([state]) => state === record.status)?.[1].toLowerCase() ?? record.status}`}
                onOpen={() => open(record)}
              />
            ))
          ) : (
            <p className="content-quiet">No entries yet.</p>
          )
        }
      >
        <form aria-label={selectedId ? saved.role : 'New entry'} onSubmit={save} inert={action.busy} noValidate>
          <Section title={selectedId ? 'Position' : 'New entry'}>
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
              <RichTextEditor
                value={form.summary}
                onChange={(value) => change({ summary: serializeRichText(value) })}
              />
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
            <NumberField
              label="Display order"
              value={form.sortOrder}
              min={-9999}
              max={9999}
              hint="Lower numbers come first."
              problem={problemOf('sortOrder')}
              onChange={(sortOrder) => change({ sortOrder })}
            />
          </Section>
          <SaveBar
            action={action}
            dirty={dirty}
            label={selectedId ? 'Save changes' : 'Create entry'}
            onReset={() => {
              setForm(saved);
              setRefused(null);
              action.clear();
            }}
          >
            {selectedId && (
              <DeleteButton
                kind="entry"
                title={saved.role}
                consequence="disappears from the Experience page. This can’t be undone."
                onDelete={remove}
              />
            )}
          </SaveBar>
        </form>
      </Split>
    </Screen>
  );
}
