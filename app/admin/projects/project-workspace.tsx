'use client';

import type { ReactNode } from 'react';
import { Screen, Section } from '../components/screen';
import type { ListedItem, LoadedItem } from '../content/content-api';
import { formatMoment, itemPath, openNew, openPath, STATES } from '../content/content-kinds';
import { follow } from '../content/item-rows';
import { confirmDiscard } from '../unsaved-changes';
import { useAction } from '../use-action';
import { Loading } from '../use-loaded';
import ProjectEntries from './project-entries';
import ProjectStatus from './project-status';
import { isPublic } from './project-state';
import { useProject } from './use-project';

/** One project: where it stands, and everything written about it. */
export default function ProjectWorkspace({ id }: { id: string }) {
  const { loaded, error, reload } = useProject(id);
  if (!loaded)
    return (
      <Screen title="Project">
        <Loading error={error} retry={reload} />
      </Screen>
    );
  if (!loaded.project)
    return (
      <div className="admin-unavailable" role="alert">
        <h2>This project no longer exists</h2>
        <button type="button" className="admin-button" onClick={() => openPath('/projects')}>
          Back to projects
        </button>
      </div>
    );
  return <Workspace id={id} project={loaded.project} entries={loaded.entries} onChanged={reload} />;
}

type Props = { id: string; project: LoadedItem; entries: ListedItem[]; onChanged: () => void };

function Workspace({ id, project, entries, onChanged }: Props) {
  const snapshot = (project.draft ?? project.live)!;
  // The form below starts again with each saved version. Kept here, its message stays.
  const statusAction = useAction();
  const start = (kind: 'log' | 'release') => {
    if (confirmDiscard()) openNew('devlog', { projectId: id, kind });
  };
  return (
    <Screen
      title={snapshot.title || 'Untitled'}
      description={snapshot.summary}
      actions={
        <>
          <button type="button" className="admin-button is-primary" onClick={() => start('log')}>
            New log
          </button>
          <button type="button" className="admin-button" onClick={() => start('release')}>
            New release
          </button>
          <a
            className="admin-button"
            href={itemPath('project', id)}
            onClick={(event) => follow(event, itemPath('project', id))}
          >
            Edit project page
          </a>
        </>
      }
    >
      <Section
        title="The page"
        description="Its title, picture, text and details are changed with “Edit project page”."
      >
        <ProjectFacts project={project} entries={entries} />
      </Section>
      {project.state !== 'trashed' && (
        <Section title="Where it stands" description="What changes most often, without opening the page.">
          <ProjectStatus key={project.version} id={id} project={project} action={statusAction} onSaved={onChanged} />
        </Section>
      )}
      <ProjectEntries entries={entries} isProjectPublic={isPublic(project)} />
    </Screen>
  );
}

function ProjectFacts({ project, entries }: { project: LoadedItem; entries: ListedItem[] }) {
  const { cover, fields, slug } = (project.draft ?? project.live)!;
  const release = entries.find((entry) => entry.logKind === 'release' && isPublic(entry));
  const version = release?.version || String(fields.version ?? '');
  const repository = String(fields.repository ?? '');
  return (
    <div className="project-facts is-wide">
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cover.src} alt="" style={{ objectPosition: `${cover.focalX}% ${cover.focalY}%` }} />
      )}
      <dl>
        <Fact name="State">
          {project.schedule && !project.schedule.error
            ? `Public on ${formatMoment(project.schedule.publishAt)}`
            : STATES[project.state]}
        </Fact>
        <Fact name="Version">{version || 'No release yet'}</Fact>
        <Fact name="GitHub">
          {repository ? (
            <a href={`https://github.com/${repository}`} target="_blank" rel="noreferrer">
              {repository}
            </a>
          ) : (
            'Not linked'
          )}
        </Fact>
        {project.live && isPublic(project) && (
          <Fact name="Website">
            <a href={`https://fadialhazim.com/projects/${project.live.slug || slug}`} target="_blank" rel="noreferrer">
              See the page
            </a>
          </Fact>
        )}
      </dl>
    </div>
  );
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div>
    <dt>{name}</dt>
    <dd>{children}</dd>
  </div>
);
