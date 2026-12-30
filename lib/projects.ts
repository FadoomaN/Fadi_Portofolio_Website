import type { RichTextDocument } from './rich-text';

/** `owner/repository`. Neither part can be `.` or `..`, which would change the GitHub address. */
export const REPOSITORY = /^[a-z0-9][\w-]*\/(?!\.{1,2}$)[\w.-]+$/i;

/** Turns a pasted GitHub address into `owner/repository`. Anything else stays as it was typed. */
export function repositoryFrom(typed: string) {
  const text = typed.trim();
  const path = text.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '');
  if (path === text) return text;
  const [owner, name] = path.split(/[/?#]/);
  return name ? `${owner}/${name.replace(/\.git$/, '')}` : path;
}

export const PROJECT_BLOCK_TYPES = [
  'title',
  'text',
  'code',
  'image',
  'milestone',
  'divider',
  'github_code',
  'github_activity',
] as const;

export const PROJECT_CODE_LANGUAGES = [
  'c',
  'cpp',
  'csharp',
  'java',
  'javascript',
  'typescript',
  'python',
  'sql',
  'bash',
  'json',
  'html',
  'css',
  'rust',
  'go',
  'assembly',
  'other',
] as const;

export type ProjectBlockType = (typeof PROJECT_BLOCK_TYPES)[number];
export const PROJECT_STAGES = ['idea', 'building', 'released', 'paused', 'finished'] as const;
export type ProjectStage = (typeof PROJECT_STAGES)[number];
export const PROJECT_STATUSES = ['draft', 'published', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** A project is a thread of dev logs and releases. Both are dev logs, so they share one editor and one order. */
export const DEV_LOG_KINDS = ['log', 'release'] as const;
export type DevLogKind = (typeof DEV_LOG_KINDS)[number];
export const CHANGE_TYPES = ['added', 'changed', 'fixed', 'removed'] as const;
/** The most changes that a release lists, and the most characters in one. */
export const MAX_CHANGES = 40;
export const MAX_CHANGE = 300;
export type Change = { type: (typeof CHANGE_TYPES)[number]; text: string };

export type DevLog = {
  id: string;
  project_id: string;
  kind: DevLogKind;
  title: string;
  slug: string;
  entry_date: string;
  version: string | null;
  tag: string | null;
  summary: string;
  share_title?: string;
  share_description?: string;
  changes: Change[];
  content: string;
  document: RichTextDocument | null;
  github_url: string | null;
};

export type ProjectBlock = {
  id?: string;
  project_id?: string;
  type: ProjectBlockType;
  sort_order: number;
  data: Record<string, unknown>;
  created_at?: string;
};

export type Project = {
  id: string;
  title: string;
  slug: string;
  category: string;
  description: string;
  cover_media_reference: string | null;
  cover_alt?: string;
  /** What search engines and shared links say instead of the title and the description. */
  share_title?: string;
  share_description?: string;
  document?: RichTextDocument | null;
  cover_position_x: number;
  cover_position_y: number;
  tags: string[];
  status: ProjectStatus;
  featured: boolean;
  sort_order: number;
  updated_at: string;
  created_at?: string;
  project_version: string | null;
  project_started_on: string | null;
  project_progress: number | null;
  project_repository: string | null;
  project_license: string | null;
  project_milestone: string | null;
  project_team: string | null;
  project_stage?: ProjectStage | null;
  github_url: string | null;
  live_url: string | null;
};
