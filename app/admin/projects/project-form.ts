import type { DevLogEntry, Project, ProjectBlock, ProjectStatus, ProjectVisibility } from '@/lib/projects';

export type ProjectForm = {
  title: string;
  slug: string;
  description: string;
  version: string;
  domain: string;
  startedOn: string;
  tags: string;
  coverMediaReference: string;
  coverPositionX: number;
  coverPositionY: number;
  repository: string;
  progress: string | number;
  status: ProjectStatus;
  blocks: ProjectBlock[];
};

export type DevLogForm = {
  id?: string;
  title: string;
  slug: string;
  entryDate: string;
  version: string;
  tag: string;
  summary: string;
  content: string;
  blocks: ProjectBlock[];
  githubUrl: string;
  status: ProjectVisibility;
};

export const percent = (value: unknown) => Math.max(0, Math.min(100, Number(value) || 0));

export const inOrder = (blocks: ProjectBlock[]) => blocks.map((block, index) => ({ ...block, sort_order: index }));

export const blankProject = (): ProjectForm => ({
  title: '', slug: '', description: '', version: '', domain: '', startedOn: '', tags: '',
  coverMediaReference: '', coverPositionX: 50, coverPositionY: 50, repository: '', progress: '', status: 'draft', blocks: [],
});

export const blankDevLog = (): DevLogForm => ({
  title: '', slug: '', entryDate: new Date().toLocaleDateString('en-CA'), version: '', tag: '',
  summary: '', content: '', blocks: [], githubUrl: '', status: 'draft',
});

export const projectToForm = (project: Project, blocks: ProjectBlock[]): ProjectForm => ({
  title: project.title,
  slug: project.slug,
  description: project.description,
  version: project.project_version ?? '',
  domain: project.category ?? '',
  startedOn: project.project_started_on ?? '',
  tags: project.tags.join(', '),
  coverMediaReference: project.cover_media_reference ?? '',
  coverPositionX: percent(project.cover_position_x ?? 50),
  coverPositionY: percent(project.cover_position_y ?? 50),
  repository: project.project_repository ?? '',
  progress: project.project_progress ?? '',
  status: project.status,
  blocks,
});

/** Entries from before content blocks keep their text in `content`. It opens as one text block. */
const devLogBlocks = (entry: DevLogEntry): ProjectBlock[] => {
  if (entry.blocks?.length) return entry.blocks;
  return entry.content.trim() ? [{ type: 'text', sort_order: 0, data: { text: entry.content } }] : [];
};

export const devLogToForm = (entry: DevLogEntry): DevLogForm => ({
  id: entry.id,
  title: entry.title,
  slug: entry.slug,
  entryDate: entry.entry_date,
  version: entry.version ?? '',
  tag: entry.tag ?? '',
  summary: entry.summary,
  content: entry.content,
  blocks: devLogBlocks(entry),
  githubUrl: entry.github_url ?? '',
  status: entry.status,
});

export const projectBody = (form: ProjectForm, id: string) => ({
  ...form,
  id,
  tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
  blocks: inOrder(form.blocks),
});

/** What is still missing before visitors can see the project. */
export function missingForPublishing(form: ProjectForm) {
  const required: Array<[string, string]> = [
    ['a title', form.title], ['a URL slug', form.slug], ['a description', form.description], ['a version', form.version],
    ['a domain', form.domain], ['a start date', form.startedOn], ['a tech stack', form.tags],
  ];
  const missing = required.filter(([, value]) => !value.trim()).map(([name]) => name);
  form.blocks.forEach(({ type, data }, index) => {
    if (type === 'code' && !String(data.code || '').trim()) missing.push(`code in block ${index + 1}`);
    if (type === 'image' && !String(data.mediaReference || '').trim()) missing.push(`an image in block ${index + 1}`);
  });
  return missing;
}
