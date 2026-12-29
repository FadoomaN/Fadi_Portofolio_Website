import type { Project } from '@/lib/projects';
import type { Action } from '../use-action';
import { percent } from './project-form';

type Props = { projects: Project[]; action: Action; onOpen: (project: Project) => void; onCreate: () => void };

export default function ProjectList({ projects, action, onOpen, onCreate }: Props) {
  return (
    <section className="project-admin-overview">
      <header>
        <small>PROJECT WORKSPACE</small>
        <h2>PROJECTS</h2>
        <button type="button" onClick={onCreate}>+ NEW PROJECT</button>
      </header>
      <div className="admin-save-state">
        <p className="admin-save-error" role="alert">{action.error}</p>
        <p role="status">{action.busy ? 'Opening the project…' : action.notice}</p>
      </div>
      {!projects.length && <p>No projects yet. Create the first one.</p>}
      <div className="project-admin-projects">
        {projects.map((project) => (
          <button type="button" className="project-admin-card" key={project.id} onClick={() => onOpen(project)}>
            <small className="project-admin-card-status">{project.status.toUpperCase()} / {project.project_version ?? 'NO VERSION'}</small>
            {project.cover_media_reference ? (
              <img
                className="project-admin-card-media"
                src={project.cover_media_reference}
                alt=""
                style={{ objectPosition: `${percent(project.cover_position_x ?? 50)}% ${percent(project.cover_position_y ?? 50)}%` }}
              />
            ) : (
              <span className="project-admin-fallback project-admin-card-media">PROJECT / {project.category || 'OTHER'}</span>
            )}
            <span className="project-admin-card-copy">
              <strong>{project.title}</strong>
              <span className="project-admin-card-domain">{project.category || 'OTHER'}</span>
              <span className="project-admin-card-description">{project.description || 'No project description yet.'}</span>
              <span className="project-admin-card-action">OPEN / EDIT ↗</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
