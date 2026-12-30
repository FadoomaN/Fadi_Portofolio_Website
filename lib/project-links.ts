import { safeReference } from './content';
import { REPOSITORY, type Project } from './projects';

export const projectPath = (project: string) => `/projects/${project}`;
export const entryPath = (project: string, entry: string) => `/projects/${project}/devlog/${entry}`;

/** Addresses that leave the site must use https. */
export function outsideLink(address: string | null | undefined) {
  return address?.startsWith('https://') ? safeReference(address) : undefined;
}

/** The project's page on GitHub, from its repository name or else from the address the owner typed. */
export function repositoryLink(project: Pick<Project, 'project_repository' | 'github_url'>) {
  const repository = project.project_repository;
  if (repository && REPOSITORY.test(repository)) return `https://github.com/${repository}`;
  return outsideLink(project.github_url);
}
