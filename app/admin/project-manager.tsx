'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PROJECT_BLOCK_TYPES, type DevLogEntry, type Project, type ProjectBlock } from '@/lib/projects';
import { adminRequest, uploadMedia } from './admin-request';
import DeleteButton from './components/delete-button';
import SaveBar from './components/save-bar';
import ProjectBlockEditor from './project-block-editor';
import DevLogs from './projects/dev-logs';
import ProjectEssentials from './projects/project-essentials';
import { blankProject, inOrder, missingForPublishing, projectBody, projectToForm, type ProjectForm } from './projects/project-form';
import ProjectList from './projects/project-list';
import { confirmDiscard, useUnsavedChanges } from './unsaved-changes';
import { useAction } from './use-action';

const PATH = '/api/admin/projects';
const SAVED_NOTICE = {
  draft: 'Saved as a draft. Visitors can’t see it.',
  published: 'Saved. Visitors see this version.',
  archived: 'Saved. The project is archived and hidden from visitors.',
};

type OpenProject = { id: string; title: string; entries: DevLogEntry[] };

export default function ProjectManager({ initialProjects }: { initialProjects: Project[] }) {
  const router = useRouter();
  const action = useAction();
  const [projects, setProjects] = useState(initialProjects);
  const [selected, setSelected] = useState<OpenProject | null>(null);
  const [form, setForm] = useState<ProjectForm>(blankProject);
  const [savedForm, setSavedForm] = useState<ProjectForm>(form);
  const dirty = Boolean(selected) && JSON.stringify(form) !== JSON.stringify(savedForm);
  useUnsavedChanges(dirty);

  const show = (project: OpenProject | null, next: ProjectForm) => { setSelected(project); setForm(next); setSavedForm(next); };
  const change = (changes: Partial<ProjectForm>) => {
    setForm((current) => ({ ...current, ...changes }));
    action.clear();
  };

  const open = (project: Project) => action.run(async () => {
    const failure = 'The project could not be loaded. Open it again before editing.';
    const [{ blocks }, { entries }] = await Promise.all([
      adminRequest<{ blocks: ProjectBlock[] }>(`${PATH}?id=${project.id}`, failure, { method: 'GET', expects: 'blocks' }),
      adminRequest<{ entries: DevLogEntry[] }>(`/api/admin/project-devlogs?projectId=${project.id}`, failure, { method: 'GET', expects: 'entries' }),
    ]);
    show({ id: project.id, title: project.title, entries }, projectToForm(project, blocks));
  });

  const create = () => {
    show({ id: '', title: 'New project', entries: [] }, blankProject());
    action.clear();
  };

  const close = () => {
    if (!confirmDiscard()) return;
    show(null, blankProject());
    action.clear();
  };

  const save = () => {
    const missing = form.status === 'published' ? missingForPublishing(form) : [];
    if (missing.length) {
      action.fail(`Not published yet. The project still needs ${new Intl.ListFormat('en').format(missing)}.`);
      return;
    }
    void action.run(async () => {
      const { project } = await adminRequest<{ project: Project }>(PATH, 'The project was not saved. Your changes are still here.', {
        expects: 'project', body: projectBody(form, selected?.id ?? ''),
      });
      const next = projectToForm(project, inOrder(form.blocks));
      setForm(next);
      setSavedForm(next);
      setSelected((current) => ({ id: project.id, title: project.title, entries: current?.entries ?? [] }));
      setProjects((current) => current.some((item) => item.id === project.id)
        ? current.map((item) => item.id === project.id ? project : item)
        : [project, ...current]);
      router.refresh();
      return SAVED_NOTICE[project.status];
    });
  };

  const uploadCover = async (file: File) => {
    await action.run(async () => {
      const coverMediaReference = await uploadMedia(file);
      setForm((current) => ({ ...current, coverMediaReference }));
      return 'Cover uploaded. Save the project to keep it.';
    });
  };

  const remove = ({ id, title }: OpenProject) => action.run(async () => {
    await adminRequest(PATH, 'The project was not deleted.', { method: 'DELETE', body: { id, confirmTitle: title } });
    setProjects((current) => current.filter((project) => project.id !== id));
    show(null, blankProject());
    router.refresh();
    return `“${title}” and its development logs were deleted.`;
  });

  return (
    <div className="project-admin-shell">
      <nav className="journey-admin-toolbar project-admin-switcher" aria-label="Threads sections">
        <button type="button" onClick={() => window.dispatchEvent(new Event('open-journey'))}>Journey</button>
        <button type="button" aria-current="page">Projects</button>
      </nav>
      <fieldset className="project-admin admin-editor-fieldset" disabled={action.busy} inert={action.busy} aria-busy={action.busy}>
        {!selected ? (
          <ProjectList projects={projects} action={action} onOpen={(project) => void open(project)} onCreate={create} />
        ) : (
          <section className="project-admin-editor">
            <header>
              <small>PROJECT / {selected.title}</small>
              <h2>PROJECT BUILDER</h2>
              <button type="button" onClick={close}>← PROJECTS</button>
            </header>
            <ProjectEssentials form={form} onChange={change} onCoverUpload={uploadCover} />
            <ProjectBlockEditor blocks={form.blocks} types={PROJECT_BLOCK_TYPES} onChange={(blocks) => change({ blocks })} />
            <DevLogs key={selected.id} projectId={selected.id} initialEntries={selected.entries} />
            <SaveBar
              action={action}
              dirty={dirty}
              label={savedForm.status !== 'published' && form.status === 'published' ? 'Publish project' : 'Save project'}
              onSave={save}
              onReset={() => { setForm(savedForm); action.clear(); }}
            >
              {selected.id && (
                <DeleteButton
                  kind="project"
                  title={selected.title}
                  consequence="will be removed with its content blocks and all its development logs. This can’t be undone."
                  typeTitle
                  onDelete={() => void remove(selected)}
                />
              )}
            </SaveBar>
          </section>
        )}
      </fieldset>
    </div>
  );
}
