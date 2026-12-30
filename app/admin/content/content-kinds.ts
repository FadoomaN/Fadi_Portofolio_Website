import type { ProjectStage } from '@/lib/projects';
import { slugify } from '@/lib/slug';
import { randomUuid } from '@/lib/uuid';
import type { ContentKind, ContentState, Snapshot } from './content-api';
import { markAsNew } from './draft-backup';

export const KINDS: Record<ContentKind, { name: string; plural: string }> = {
  journey: { name: 'Story', plural: 'Stories' },
  project: { name: 'Project', plural: 'Projects' },
  devlog: { name: 'Dev log', plural: 'Dev logs' },
  news: { name: 'News post', plural: 'News' },
};
export const KIND_NAMES = Object.keys(KINDS) as ContentKind[];
export const isKind = (value: string | undefined): value is ContentKind => KIND_NAMES.some((kind) => kind === value);

export const STATES: Record<ContentState, string> = {
  draft: 'Draft',
  live: 'Public',
  changed: 'Public, with changes to publish',
  archived: 'Archived',
  trashed: 'In the trash',
};

export const QUICK_POST = '/content/quick';
export const TEMPLATE_LIST = '/content/templates';
export const CALENDAR = '/content/calendar';
export const PAGE_TEXTS = '/texts';
export const SITE_MENU_PATH = '/texts/menu';
/** The names of `PROJECT_STAGES`. */
export const STAGES: Record<ProjectStage, string> = {
  idea: 'Idea',
  building: 'Being built',
  released: 'Released',
  paused: 'Paused',
  finished: 'Finished',
};
export const STAGE_OPTIONS: [value: string, name: string][] = [['', 'Not chosen'], ...Object.entries(STAGES)];

export const projectPath = (id: string) => `/projects/${id}`;
export const itemPath = (kind: ContentKind, id: string) => `/content/${kind}/${id}`;

/** Where an item belongs, for the way back from it: its project, or the list it is in. */
export function homeOf(kind: ContentKind, id: string, { fields }: Snapshot, isStored: boolean) {
  if (kind === 'project' && !isStored) return { name: 'Projects', path: '/projects' };
  const projectId = kind === 'project' ? id : kind === 'devlog' && fields.projectId;
  return projectId ? { name: 'Project', path: projectPath(String(projectId)) } : { name: 'Content', path: '/content' };
}

/** Changes the address without asking the server for the whole workspace again. */
export const openPath = (path: string) => window.history.pushState(null, '', path);

/** `fields` are what the item starts with, such as the thread or project it belongs to. */
export function openNew(kind: ContentKind, fields: Snapshot['fields'] = {}) {
  const id = randomUuid();
  markAsNew(id, fields);
  openPath(itemPath(kind, id));
}

const today = () => new Date().toLocaleDateString('en-CA');

export function blankSnapshot(kind: ContentKind, given: Snapshot['fields'] = {}): Snapshot {
  const fields: Record<ContentKind, Snapshot['fields']> = {
    journey: { threadId: '', publishedOn: today(), commentsEnabled: true, sortOrder: 0 },
    project: { startedOn: today() },
    devlog: { projectId: '', entryDate: today() },
    news: {},
  };
  return {
    title: '',
    slug: '',
    summary: '',
    cover: null,
    body: { type: 'doc', content: [{ type: 'paragraph' }] },
    fields: { ...fields[kind], ...given },
  };
}

export const slugFrom = (title: string) => slugify(title.slice(0, 120));

/** A date without a time, as the database gives it. */
export const formatDay = (value: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(value),
  );

/** What a new item takes over from another one: all but the choices that were made for that item alone. */
export function copyOf(kind: ContentKind, snapshot: Snapshot, title: string): Snapshot {
  const fields = { ...snapshot.fields };
  delete fields.shareTitle;
  delete fields.shareDescription;
  delete fields.version;
  delete fields.changes;
  if (kind === 'project') fields.featured = false;
  return { ...snapshot, title, slug: slugFrom(title), fields };
}

export const formatMoment = (value: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
