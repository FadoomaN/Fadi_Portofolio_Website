'use client';

import { useState, type FormEvent } from 'react';
import DeleteButton from '../components/delete-button';
import SaveBar from '../components/save-bar';
import { Screen, Split, SplitEntry } from '../components/screen';
import { confirmDiscard, useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';
import { Loading, useLoaded } from '../use-loaded';
import {
  deleteExperience,
  EXPERIENCES,
  formOf,
  periodOf,
  saveExperience,
  STATES,
  type Experience,
  type ExperienceForm,
} from './career-api';
import CareerFields from './career-fields';
import CareerOrder from './career-order';

const TEXTS = {
  title: 'Career',
  description: 'Jobs, education and other experience, as listed on the Experience page.',
};
const NOTICES: Record<string, string> = {
  draft: 'Saved. Only you can see this entry.',
  published: 'Saved. Visitors see this version.',
  archived: 'Saved. Visitors can’t see this entry.',
};

/** Long lists need a search. Short ones are quicker to read. */
const SEARCH_FROM = 8;

export default function CareerPanel() {
  const { result, error, retry } = useLoaded<{ experiences: Experience[] }>(EXPERIENCES);
  return result ? (
    <Career stored={result.experiences} />
  ) : (
    <Screen {...TEXTS}>
      <Loading error={error} retry={retry} />
    </Screen>
  );
}

function Career({ stored }: { stored: Experience[] }) {
  const [experiences, setExperiences] = useState(stored);
  const [selectedId, setSelectedId] = useState<string | null>(stored[0]?.id ?? null);
  const [isOrdering, setOrdering] = useState(false);

  if (isOrdering)
    return (
      <CareerOrder
        stored={experiences}
        onSaved={(next) => {
          setExperiences(next);
          setOrdering(false);
        }}
        onClose={() => setOrdering(false)}
      />
    );
  return (
    <CareerEditor
      experiences={experiences}
      initialId={selectedId}
      onSelected={setSelectedId}
      onChanged={setExperiences}
      onOrder={() => setOrdering(true)}
    />
  );
}

type EditorProps = {
  experiences: Experience[];
  initialId: string | null;
  onSelected: (id: string | null) => void;
  onChanged: (experiences: Experience[]) => void;
  onOrder: () => void;
};

function CareerEditor({ experiences, initialId, onSelected, onChanged, onOrder }: EditorProps) {
  const [selectedId, setSelectedId] = useState(initialId);
  const [saved, setSaved] = useState(() => formOf(experiences.find(({ id }) => id === initialId) ?? null));
  const [form, setForm] = useState(saved);
  const [search, setSearch] = useState('');
  const action = useAction();
  const dirty = (Object.keys(form) as Array<keyof ExperienceForm>).some((key) => form[key] !== saved[key]);
  useUnsavedChanges(dirty);

  const show = (experience: Experience | null) => {
    const id = experience?.id ?? null;
    setSelectedId(id);
    onSelected(id);
    setSaved(formOf(experience));
    setForm(formOf(experience));
  };
  const open = (experience: Experience | null) => {
    if ((experience && experience.id === selectedId) || !confirmDiscard(dirty)) return;
    show(experience);
    action.clear();
  };
  const change = (changes: Partial<ExperienceForm>) => {
    setForm((current) => ({ ...current, ...changes }));
    action.clear();
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    void action.run(async () => {
      const experience = await saveExperience(selectedId, form);
      onChanged(
        selectedId
          ? experiences.map((other) => (other.id === experience.id ? experience : other))
          : [experience, ...experiences],
      );
      show(experience);
      return NOTICES[experience.status];
    });
  };
  const remove = () =>
    void action.run(async () => {
      await deleteExperience(selectedId!);
      const remaining = experiences.filter(({ id }) => id !== selectedId);
      onChanged(remaining);
      show(remaining[0] ?? null);
      return 'Deleted.';
    });

  const query = search.trim().toLowerCase();
  const listed = experiences.filter(({ role, organization }) =>
    `${role} ${organization}`.toLowerCase().includes(query),
  );

  return (
    <Screen
      {...TEXTS}
      actions={
        <>
          {experiences.length > 1 && (
            <button
              type="button"
              className="admin-button"
              disabled={action.busy}
              onClick={() => {
                if (confirmDiscard(dirty)) onOrder();
              }}
            >
              Change the order
            </button>
          )}
          <button type="button" className="admin-button is-primary" disabled={action.busy} onClick={() => open(null)}>
            New entry
          </button>
        </>
      }
    >
      <Split
        listLabel="Career entries"
        list={
          <>
            {experiences.length >= SEARCH_FROM && (
              <input
                type="search"
                className="admin-split-search"
                value={search}
                placeholder="Search entries"
                aria-label="Search entries"
                onChange={(event) => setSearch(event.target.value)}
              />
            )}
            {!listed.length && (
              <p className="content-quiet">{experiences.length ? 'Nothing found.' : 'No entries yet.'}</p>
            )}
            {listed.map((experience) => (
              <SplitEntry
                key={experience.id}
                title={experience.role}
                detail={experience.organization}
                isCurrent={experience.id === selectedId}
                note={`${periodOf(experience)}, ${STATES.find(([state]) => state === experience.status)?.[1].toLowerCase() ?? experience.status}`}
                onOpen={() => open(experience)}
              />
            ))}
          </>
        }
      >
        <form aria-label={selectedId ? saved.role : 'New entry'} onSubmit={save} inert={action.busy} noValidate>
          <CareerFields form={form} isNew={!selectedId} problemOf={action.problemOf} onChange={change} />
          <SaveBar
            action={action}
            dirty={dirty}
            label={selectedId ? 'Save changes' : 'Create entry'}
            onReset={() => {
              setForm(saved);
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
