import type { ProjectStatus } from '@/lib/projects';
import MediaPositionEditor from '../media-position-editor';
import type { ProjectForm } from './project-form';

type Props = {
  form: ProjectForm;
  onChange: (changes: Partial<ProjectForm>) => void;
  onCoverUpload: (file: File) => Promise<void>;
};

type TextField = 'title' | 'slug' | 'version' | 'domain' | 'startedOn' | 'tags' | 'repository';

export default function ProjectEssentials({ form, onChange, onCoverUpload }: Props) {
  const input = (label: string, key: TextField, type = 'text') => (
    <label>
      {label}
      <input type={type} value={form[key]} onChange={(event) => onChange({ [key]: event.target.value })} />
    </label>
  );

  return (
    <fieldset className="project-admin-essentials">
      <legend>PROJECT ESSENTIALS</legend>
      {input('Title', 'title')}
      {input('Slug', 'slug')}
      <label>
        Description
        <textarea value={form.description} onChange={(event) => onChange({ description: event.target.value })} />
      </label>
      {input('Version', 'version')}
      {input('Domain', 'domain')}
      {input('Started', 'startedOn', 'date')}
      {input('Stack', 'tags')}
      <section className="project-cover-picker">
        <MediaPositionEditor
          src={form.coverMediaReference}
          x={form.coverPositionX}
          y={form.coverPositionY}
          label="COVER FOCAL POSITION"
          onChange={(x, y) => onChange({ coverPositionX: x, coverPositionY: y })}
          onUpload={onCoverUpload}
          onRemove={() => onChange({ coverMediaReference: '' })}
        />
      </section>
      {input('Repository', 'repository')}
      <label>
        Progress
        <input type="number" min="0" max="100" value={form.progress} onChange={(event) => onChange({ progress: event.target.value })} />
      </label>
      <label>
        Visibility
        <select value={form.status} onChange={(event) => onChange({ status: event.target.value as ProjectStatus })}>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
      </label>
    </fieldset>
  );
}
