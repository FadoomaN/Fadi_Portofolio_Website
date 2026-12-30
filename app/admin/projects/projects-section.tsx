'use client';

import '../content/content.css';
import './projects.css';
import ProjectList from './project-list';
import ProjectWorkspace from './project-workspace';

/** Shows what the address names: `/projects` or `/projects/<id>`. */
export default function ProjectsSection({ path: [id] }: { path: string[] }) {
  return id ? <ProjectWorkspace key={id} id={id} /> : <ProjectList />;
}
