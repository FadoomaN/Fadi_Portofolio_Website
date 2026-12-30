'use client';

import { useRef, useState } from 'react';
import { NumberField, SelectField, TextField } from '../components/field';
import SaveBar from '../components/save-bar';
import { itemApi, type LoadedItem } from '../content/content-api';
import { STAGE_OPTIONS } from '../content/content-kinds';
import { useUnsavedChanges } from '../unsaved-changes';
import type { Action } from '../use-action';

type Status = { stage: string | null; progress: number | null; milestone: string };
type Props = { id: string; project: LoadedItem; action: Action; onSaved: () => void };

function readStatus(project: LoadedItem): Status {
  const { fields } = (project.draft ?? project.live)!;
  return {
    stage: (fields.stage as string | null) ?? null,
    progress: (fields.progress as number | null) ?? null,
    milestone: String(fields.milestone ?? ''),
  };
}

/** Saves the fields that change most. A page without other changes is published at once, so that visitors see them. */
export default function ProjectStatus({ id, project, action, onSaved }: Props) {
  const [saved] = useState(() => readStatus(project));
  const [status, setStatus] = useState(saved);
  /** The draft can be saved although publishing it failed. A second try then continues from that draft. */
  const storedVersion = useRef(project.version);
  const dirty = JSON.stringify(status) !== JSON.stringify(saved);
  const isPublishedAtOnce = project.state === 'live';
  useUnsavedChanges(dirty);

  const change = (changes: Partial<Status>) => {
    setStatus((current) => ({ ...current, ...changes }));
    action.clear();
  };
  const save = () =>
    void action.run(async () => {
      const api = itemApi('project', id);
      const snapshot = (project.draft ?? project.live)!;
      const fields = { ...snapshot.fields, ...status };
      const { version } = await api.saveDraft({ ...snapshot, fields }, storedVersion.current);
      storedVersion.current = version;
      if (isPublishedAtOnce) await api.publish(version, false);
      onSaved();
      return isPublishedAtOnce ? 'Saved. Visitors see it now.' : 'Saved in the draft.';
    });

  return (
    <>
      <SelectField
        label="Stage"
        value={status.stage ?? ''}
        options={STAGE_OPTIONS}
        problem={action.problemOf('stage')}
        onChange={(stage) => change({ stage: stage || null })}
      />
      <NumberField
        label="Progress in percent"
        value={status.progress}
        min={0}
        max={100}
        hint="Leave empty to hide it."
        problem={action.problemOf('progress')}
        onChange={(progress) => change({ progress })}
      />
      <div className="is-wide">
        <TextField
          label="What comes next"
          value={status.milestone}
          max={180}
          hint="The next milestone, in a few words."
          problem={action.problemOf('milestone')}
          onChange={(milestone) => change({ milestone })}
        />
      </div>
      <div className="is-wide">
        <SaveBar
          action={action}
          dirty={dirty}
          label={isPublishedAtOnce ? 'Save and publish' : 'Save in the draft'}
          onSave={save}
          onReset={() => {
            setStatus(saved);
            action.clear();
          }}
        />
      </div>
    </>
  );
}
